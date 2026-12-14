import crypto from "node:crypto";
import { and, eq, or, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { organizations, type PlanTier, securityLogs } from "@/db/schema";
import { getClientIp, logSecurityEvent } from "@/lib/api-auth";

const MAX_WEBHOOK_BYTES = 256 * 1024;

const webhookPayloadSchema = z.object({
  id: z.string().optional(),
  event_id: z.string().optional(),
  event: z.string().optional(),
  type: z.string().optional(),
  data: z
    .object({
      customer_id: z.string().optional(),
      subscription_id: z.string().optional(),
      status: z.string().optional(),
      product_id: z.string().optional(),
      plan_tier: z.string().optional(),
      metadata: z.record(z.string(), z.unknown()).optional(),
    })
    .optional(),
});

const SIGNATURE_HEADERS = [
  "x-webhook-signature",
  "webhook-signature",
  "dodo-signature",
  "polar-signature",
] as const;

function getWebhookSignatureHeader(request: Request): string | null {
  for (const header of SIGNATURE_HEADERS) {
    const val = request.headers.get(header)?.trim();
    if (val) {
      return val;
    }
  }
  return null;
}

function normalizeSignatureCandidate(rawHeader: string): string {
  let candidate = rawHeader.trim();

  // Support "t=...,v1=..." style headers
  if (candidate.includes(",") && candidate.includes("v1=")) {
    const parts = candidate.split(",");
    const v1Part = parts.find((p) => p.trim().startsWith("v1="));
    if (v1Part) {
      candidate = v1Part.trim();
    }
  }

  if (candidate.toLowerCase().startsWith("sha256=")) {
    candidate = candidate.slice(7);
  } else if (candidate.toLowerCase().startsWith("v1=")) {
    candidate = candidate.slice(3);
  } else if (candidate.toLowerCase().startsWith("v1,")) {
    candidate = candidate.slice(3);
  }

  return candidate.trim();
}

function constantTimeEqual(a: string, b: string): boolean {
  const aBytes = new TextEncoder().encode(a);
  const bBytes = new TextEncoder().encode(b);
  if (aBytes.length !== bBytes.length) {
    return false;
  }
  let diff = 0;
  for (let i = 0; i < aBytes.length; i++) {
    diff |= aBytes[i] ^ bBytes[i];
  }
  return diff === 0;
}

async function verifyHmacSha256Signature(
  rawBody: string,
  secret: string,
  signatureHeader: string
): Promise<boolean> {
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );

  const signatureBuffer = await crypto.subtle.sign(
    "HMAC",
    key,
    encoder.encode(rawBody)
  );
  const bytes = new Uint8Array(signatureBuffer);
  const expectedHex = Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");

  let binary = "";
  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }
  const expectedBase64 = btoa(binary);

  const candidate = normalizeSignatureCandidate(signatureHeader);
  return (
    constantTimeEqual(candidate.toLowerCase(), expectedHex) ||
    constantTimeEqual(candidate, expectedBase64)
  );
}

function resolvePlanTier(params: {
  eventName: string;
  status?: string;
  planTierRaw?: string;
  productId?: string;
}): PlanTier | null {
  const eventLower = params.eventName.toLowerCase();
  const statusLower = (params.status ?? "").toLowerCase();

  if (
    eventLower.includes("cancel") ||
    eventLower.includes("revoked") ||
    eventLower.includes("expired") ||
    statusLower === "canceled" ||
    statusLower === "cancelled" ||
    statusLower === "expired"
  ) {
    return "FREE_TEASER";
  }

  const rawCandidate = (params.planTierRaw || params.productId || "")
    .trim()
    .toUpperCase();

  if (
    rawCandidate === "AGENCY_PRO" ||
    rawCandidate.includes("AGENCY_PRO") ||
    rawCandidate.includes("AGENCY-PRO") ||
    (process.env.BILLING_PRODUCT_AGENCY_PRO &&
      params.productId === process.env.BILLING_PRODUCT_AGENCY_PRO)
  ) {
    return "AGENCY_PRO";
  }

  if (
    rawCandidate === "AGENCY" ||
    rawCandidate.includes("AGENCY") ||
    (process.env.BILLING_PRODUCT_AGENCY &&
      params.productId === process.env.BILLING_PRODUCT_AGENCY)
  ) {
    return "AGENCY";
  }

  if (
    rawCandidate === "SOLO" ||
    rawCandidate.includes("SOLO") ||
    (process.env.BILLING_PRODUCT_SOLO &&
      params.productId === process.env.BILLING_PRODUCT_SOLO)
  ) {
    return "SOLO";
  }

  if (rawCandidate === "FREE_TEASER") {
    return "FREE_TEASER";
  }

  return null;
}

function getWebhookIdempotencyKey(
  request: Request,
  rawBody: string,
  payload: z.infer<typeof webhookPayloadSchema>
): string {
  const headerId =
    request.headers.get("webhook-id")?.trim() ||
    request.headers.get("svix-id")?.trim() ||
    request.headers.get("x-webhook-id")?.trim();

  if (headerId) {
    return `hdr:${headerId.slice(0, 128)}`;
  }

  const payloadId = (payload.id || payload.event_id)?.trim();
  if (payloadId) {
    return `evt:${payloadId.slice(0, 128)}`;
  }

  const digest = crypto.createHash("sha256").update(rawBody).digest("hex");
  return `sha256:${digest}`;
}

export async function POST(request: Request) {
  try {
    const secret = process.env.BILLING_WEBHOOK_SECRET;
    if (
      !secret ||
      secret.trim().length === 0 ||
      secret.startsWith("whsec_replace-")
    ) {
      return Response.json(
        { error: "Billing webhook secret is not configured" },
        { status: 503 }
      );
    }

    const signatureHeader = getWebhookSignatureHeader(request);
    if (!signatureHeader) {
      return Response.json(
        { error: "Missing webhook signature" },
        { status: 401 }
      );
    }

    const rawBody = await request.text();
    if (rawBody.length > MAX_WEBHOOK_BYTES) {
      return Response.json(
        { error: "Webhook payload too large" },
        { status: 413 }
      );
    }

    const isValidSignature = await verifyHmacSha256Signature(
      rawBody,
      secret,
      signatureHeader
    );

    if (!isValidSignature) {
      return Response.json(
        { error: "Invalid webhook signature" },
        { status: 401 }
      );
    }

    let body: unknown;
    try {
      body = JSON.parse(rawBody);
    } catch {
      return Response.json({ error: "Invalid JSON payload" }, { status: 400 });
    }

    const parsed = webhookPayloadSchema.safeParse(body);
    if (!parsed.success) {
      return Response.json(
        {
          error: parsed.error.issues[0]?.message ?? "Invalid webhook payload",
        },
        { status: 400 }
      );
    }

    if (!process.env.DATABASE_URL?.trim()) {
      return Response.json(
        { error: "DATABASE_URL is not configured" },
        { status: 503 }
      );
    }

    const idempotencyKey = getWebhookIdempotencyKey(
      request,
      rawBody,
      parsed.data
    );

    const [existingEvent] = await db
      .select({ id: securityLogs.id })
      .from(securityLogs)
      .where(
        and(
          eq(securityLogs.eventType, "BILLING_WEBHOOK_PROCESSED"),
          sql`${securityLogs.metadataJson}->>'idempotencyKey' = ${idempotencyKey}`
        )
      )
      .limit(1);

    if (existingEvent) {
      return Response.json(
        { received: true, duplicate: true },
        { status: 200 }
      );
    }

    const eventName = parsed.data.event || parsed.data.type || "unknown";
    const data = parsed.data.data ?? {};
    const metadata = data.metadata ?? {};

    const orgIdFromMetadata =
      typeof metadata.organizationId === "string"
        ? metadata.organizationId
        : typeof metadata.org_id === "string"
          ? metadata.org_id
          : undefined;

    const resolvedTier = resolvePlanTier({
      eventName,
      status: data.status,
      planTierRaw: data.plan_tier,
      productId: data.product_id,
    });

    let targetOrgId: string | null = orgIdFromMetadata ?? null;

    if (!targetOrgId && (data.customer_id || data.subscription_id)) {
      const conditions = [];
      if (data.customer_id) {
        conditions.push(eq(organizations.billingCustomerId, data.customer_id));
      }
      if (data.subscription_id) {
        conditions.push(
          eq(organizations.billingSubscriptionId, data.subscription_id)
        );
      }

      const [matchedOrg] = await db
        .select({ id: organizations.id })
        .from(organizations)
        .where(conditions.length > 1 ? or(...conditions) : conditions[0])
        .limit(1);

      targetOrgId = matchedOrg?.id ?? null;
    }

    if (targetOrgId) {
      await db
        .update(organizations)
        .set({
          ...(resolvedTier ? { planTier: resolvedTier } : {}),
          ...(data.customer_id ? { billingCustomerId: data.customer_id } : {}),
          ...(data.subscription_id
            ? { billingSubscriptionId: data.subscription_id }
            : {}),
          ...(data.status ? { subscriptionStatus: data.status } : {}),
          updatedAt: new Date(),
        })
        .where(eq(organizations.id, targetOrgId));
    }

    await logSecurityEvent({
      orgId: targetOrgId,
      userId: null,
      eventType: "BILLING_WEBHOOK_PROCESSED",
      ipAddress: getClientIp(request),
      metadata: {
        idempotencyKey,
        event: eventName,
        planTier: resolvedTier ?? "unchanged",
        customerId: data.customer_id,
        subscriptionId: data.subscription_id,
        status: data.status,
      },
    });

    return Response.json({ received: true }, { status: 200 });
  } catch (err) {
    console.error("[api/webhooks/billing] Unexpected error:", err);
    return Response.json({ error: "Internal server error" }, { status: 500 });
  }
}
