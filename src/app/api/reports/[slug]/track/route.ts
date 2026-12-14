import crypto from "node:crypto";
import { and, eq, gte, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { audits, auditViews, members, organizations, users } from "@/db/schema";
import { getClientIp } from "@/lib/api-auth";
import { sendProspectOpenAlertEmail } from "@/lib/email";

const trackEventSchema = z.object({
  event: z.enum(["open", "heartbeat", "cta_click"]),
  viewId: z.string().trim().uuid("Invalid viewId").optional(),
  durationSeconds: z.number().int().min(0).max(86400).optional(),
});

const SIX_HOURS_MS = 6 * 60 * 60 * 1000;

function hashViewerIp(ip: string): string {
  const salt = process.env.BETTER_AUTH_SECRET || "report-view-tracking-salt";
  return crypto.createHash("sha256").update(`${salt}:${ip}`).digest("hex");
}

function getAppBaseUrl(): string {
  return (
    process.env.NEXT_PUBLIC_APP_URL ||
    process.env.BETTER_AUTH_URL ||
    "http://localhost:3000"
  ).replace(/\/+$/, "");
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ slug: string }> }
) {
  try {
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return Response.json({ error: "Invalid JSON body" }, { status: 400 });
    }

    const parsed = trackEventSchema.safeParse(body);
    if (!parsed.success) {
      return Response.json(
        {
          error:
            parsed.error.issues[0]?.message ?? "Invalid tracking payload",
        },
        { status: 400 }
      );
    }

    if (!process.env.DATABASE_URL) {
      return Response.json({ ok: true, persisted: false }, { status: 200 });
    }

    const { slug } = await params;
    if (!slug || slug.length > 64) {
      return Response.json({ error: "Invalid report slug" }, { status: 400 });
    }

    const [audit] = await db
      .select({
        id: audits.id,
        orgId: audits.orgId,
        domain: audits.domain,
        publicSlug: audits.publicSlug,
      })
      .from(audits)
      .where(eq(audits.publicSlug, slug))
      .limit(1);

    if (!audit) {
      return Response.json({ error: "Report not found" }, { status: 404 });
    }

    const clientIp = getClientIp(request);
    const viewerIpHash = hashViewerIp(clientIp);
    const userAgent = request.headers.get("user-agent")?.slice(0, 512) ?? null;

    const { event, viewId, durationSeconds } = parsed.data;

    if (event === "open") {
      const sixHoursAgo = new Date(Date.now() - SIX_HOURS_MS);
      const [recentView] = await db
        .select({ id: auditViews.id })
        .from(auditViews)
        .where(
          and(
            eq(auditViews.auditId, audit.id),
            eq(auditViews.viewerIpHash, viewerIpHash),
            gte(auditViews.viewedAt, sixHoursAgo)
          )
        )
        .limit(1);

      const newViewId = crypto.randomUUID();
      await db.insert(auditViews).values({
        id: newViewId,
        auditId: audit.id,
        orgId: audit.orgId,
        viewerIpHash,
        userAgent,
        durationSeconds: 0,
        ctaClicked: false,
      });

      if (!recentView && audit.orgId) {
        try {
          const [owner] = await db
            .select({
              email: users.email,
              brandName: organizations.brandName,
              orgName: organizations.name,
            })
            .from(members)
            .innerJoin(users, eq(members.userId, users.id))
            .innerJoin(
              organizations,
              eq(members.organizationId, organizations.id)
            )
            .where(
              and(
                eq(members.organizationId, audit.orgId),
                eq(members.role, "owner")
              )
            )
            .limit(1);

          if (owner?.email) {
            await sendProspectOpenAlertEmail({
              to: owner.email,
              domain: audit.domain,
              auditUrl: `${getAppBaseUrl()}/dashboard/audits/${audit.id}`,
              brandName: owner.brandName || owner.orgName,
            });
          }
        } catch (err) {
          console.error(
            "[report-track] Failed to send prospect open alert:",
            err
          );
        }
      }

      return Response.json({ ok: true, viewId: newViewId }, { status: 200 });
    }

    if (event === "heartbeat") {
      if (!viewId) {
        return Response.json(
          { error: "viewId is required for heartbeat events" },
          { status: 400 }
        );
      }

      const nextDuration = durationSeconds ?? 0;
      await db
        .update(auditViews)
        .set({
          durationSeconds: sql`GREATEST(${auditViews.durationSeconds}, ${nextDuration})`,
        })
        .where(and(eq(auditViews.id, viewId), eq(auditViews.auditId, audit.id)));

      return Response.json({ ok: true, viewId }, { status: 200 });
    }

    // event === "cta_click"
    if (viewId) {
      const updated = await db
        .update(auditViews)
        .set({ ctaClicked: true })
        .where(and(eq(auditViews.id, viewId), eq(auditViews.auditId, audit.id)))
        .returning({ id: auditViews.id });

      if (updated.length > 0) {
        return Response.json({ ok: true, viewId }, { status: 200 });
      }
    }

    const fallbackViewId = crypto.randomUUID();
    await db.insert(auditViews).values({
      id: fallbackViewId,
      auditId: audit.id,
      orgId: audit.orgId,
      viewerIpHash,
      userAgent,
      durationSeconds: durationSeconds ?? 0,
      ctaClicked: true,
    });

    return Response.json({ ok: true, viewId: fallbackViewId }, { status: 200 });
  } catch (err) {
    console.error("[api/reports/[slug]/track] Unexpected error:", err);
    return Response.json({ error: "Internal server error" }, { status: 500 });
  }
}
