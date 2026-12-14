import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { organizations } from "@/db/schema";
import {
  getClientIp,
  logSecurityEvent,
  requireOrgSession,
} from "@/lib/api-auth";
import { canUseWhiteLabel } from "@/lib/quotas";

function isValidHttpUrlOrEmpty(value: string): boolean {
  if (value === "") {
    return true;
  }
  try {
    const parsed = new URL(value);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

const optionalUrlSchema = z
  .string()
  .trim()
  .refine(isValidHttpUrlOrEmpty, "Must be a valid http:// or https:// URL")
  .nullable()
  .optional();

const brandingPatchSchema = z.object({
  brandName: z.string().trim().max(120).nullable().optional(),
  brandLogoUrl: optionalUrlSchema,
  brandColor: z
    .string()
    .trim()
    .refine(
      (val) => val === "" || /^#[0-9a-fA-F]{6}$/.test(val),
      "brandColor must be a 6-digit hex color (#RRGGBB)"
    )
    .nullable()
    .optional(),
  brandCtaText: z.string().trim().max(100).nullable().optional(),
  brandCtaUrl: optionalUrlSchema,
});

function normalizeNullableText(value: string | null | undefined): string | null | undefined {
  if (value === undefined) {
    return undefined;
  }
  if (value === null || value.trim() === "") {
    return null;
  }
  return value.trim();
}

export async function GET(request: Request) {
  try {
    const orgSession = await requireOrgSession(request);
    if (!orgSession.ok) {
      return Response.json(
        { error: orgSession.error },
        { status: orgSession.status }
      );
    }

    return Response.json(
      {
        branding: {
          brandName: orgSession.org.brandName,
          brandLogoUrl: orgSession.org.brandLogoUrl,
          brandColor: orgSession.org.brandColor,
          brandCtaText: orgSession.org.brandCtaText,
          brandCtaUrl: orgSession.org.brandCtaUrl,
          customDomain: orgSession.org.customDomain,
        },
        planTier: orgSession.org.planTier,
        whiteLabelEnabled: canUseWhiteLabel(orgSession.org.planTier),
      },
      { status: 200 }
    );
  } catch (err) {
    console.error("[api/org/branding] GET error:", err);
    return Response.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  try {
    const orgSession = await requireOrgSession(request);
    if (!orgSession.ok) {
      return Response.json(
        { error: orgSession.error },
        { status: orgSession.status }
      );
    }

    if (orgSession.role !== "owner" && orgSession.role !== "admin") {
      return Response.json(
        { error: "Only workspace owners or admins can update branding" },
        { status: 403 }
      );
    }

    if (!canUseWhiteLabel(orgSession.org.planTier)) {
      return Response.json(
        { error: "White-label branding requires AGENCY plan or higher" },
        { status: 403 }
      );
    }

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return Response.json({ error: "Invalid JSON body" }, { status: 400 });
    }

    const parsed = brandingPatchSchema.safeParse(body);
    if (!parsed.success) {
      return Response.json(
        {
          error: parsed.error.issues[0]?.message ?? "Invalid branding payload",
        },
        { status: 400 }
      );
    }

    const updates: Partial<typeof organizations.$inferInsert> = {
      updatedAt: new Date(),
    };

    const brandName = normalizeNullableText(parsed.data.brandName);
    if (brandName !== undefined) updates.brandName = brandName;

    const brandLogoUrl = normalizeNullableText(parsed.data.brandLogoUrl);
    if (brandLogoUrl !== undefined) updates.brandLogoUrl = brandLogoUrl;

    const brandColor = normalizeNullableText(parsed.data.brandColor);
    if (brandColor !== undefined) updates.brandColor = brandColor;

    const brandCtaText = normalizeNullableText(parsed.data.brandCtaText);
    if (brandCtaText !== undefined) updates.brandCtaText = brandCtaText;

    const brandCtaUrl = normalizeNullableText(parsed.data.brandCtaUrl);
    if (brandCtaUrl !== undefined) updates.brandCtaUrl = brandCtaUrl;

    const [updatedOrg] = await db
      .update(organizations)
      .set(updates)
      .where(eq(organizations.id, orgSession.org.id))
      .returning();

    await logSecurityEvent({
      orgId: orgSession.org.id,
      userId: orgSession.user.id,
      eventType: "BRANDING_UPDATED",
      ipAddress: getClientIp(request),
      metadata: {
        updatedFields: Object.keys(updates).filter((k) => k !== "updatedAt"),
      },
    });

    return Response.json({ org: updatedOrg }, { status: 200 });
  } catch (err) {
    console.error("[api/org/branding] PATCH error:", err);
    return Response.json({ error: "Internal server error" }, { status: 500 });
  }
}
