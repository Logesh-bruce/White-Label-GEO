import crypto from "node:crypto";
import { and, asc, eq } from "drizzle-orm";
import { db } from "@/db";
import {
  members,
  organizations,
  securityLogs,
  type Organization,
} from "@/db/schema";
import { auth, type AuthSession } from "@/lib/auth";

export type OrgSessionResult =
  | {
      ok: true;
      user: AuthSession["user"];
      session: AuthSession["session"];
      org: Organization;
      role: string;
    }
  | {
      ok: false;
      status: 401 | 403;
      error: string;
    };

/**
 * Extracts the client IP address from standard proxy/CDN headers.
 */
export function getClientIp(request: Request): string {
  const cfIp = request.headers.get("cf-connecting-ip")?.trim();
  if (cfIp) {
    return cfIp;
  }

  const forwardedFor = request.headers.get("x-forwarded-for");
  if (forwardedFor) {
    const firstIp = forwardedFor.split(",")[0]?.trim();
    if (firstIp) {
      return firstIp;
    }
  }

  const realIp = request.headers.get("x-real-ip")?.trim();
  if (realIp) {
    return realIp;
  }

  return "unknown";
}

/**
 * Validates the Better Auth session and resolves the user's active organization
 * and membership role.
 */
export async function requireOrgSession(
  request: Request
): Promise<OrgSessionResult> {
  if (
    !process.env.DATABASE_URL?.trim() ||
    (process.env.NODE_ENV === "production" &&
      !process.env.BETTER_AUTH_SECRET?.trim())
  ) {
    return { ok: false, status: 401, error: "Unauthorized" };
  }

  let sessionData: AuthSession | null = null;
  try {
    sessionData = await auth.api.getSession({ headers: request.headers });
  } catch {
    return { ok: false, status: 401, error: "Unauthorized" };
  }

  if (!sessionData) {
    return { ok: false, status: 401, error: "Unauthorized" };
  }

  const activeOrgId = sessionData.session.activeOrganizationId;

  if (activeOrgId) {
    const [activeRow] = await db
      .select({
        org: organizations,
        role: members.role,
      })
      .from(members)
      .innerJoin(organizations, eq(members.organizationId, organizations.id))
      .where(
        and(
          eq(members.userId, sessionData.user.id),
          eq(members.organizationId, activeOrgId)
        )
      )
      .limit(1);

    if (activeRow) {
      return {
        ok: true,
        user: sessionData.user,
        session: sessionData.session,
        org: activeRow.org,
        role: activeRow.role,
      };
    }
  }

  const [fallbackRow] = await db
    .select({
      org: organizations,
      role: members.role,
    })
    .from(members)
    .innerJoin(organizations, eq(members.organizationId, organizations.id))
    .where(eq(members.userId, sessionData.user.id))
    .orderBy(asc(members.createdAt))
    .limit(1);

  if (!fallbackRow) {
    return {
      ok: false,
      status: 403,
      error: "No active organization found for user",
    };
  }

  return {
    ok: true,
    user: sessionData.user,
    session: sessionData.session,
    org: fallbackRow.org,
    role: fallbackRow.role,
  };
}

/**
 * Records a security or audit event in `security_logs` without throwing
 * if the database is unreachable.
 */
export async function logSecurityEvent(params: {
  orgId?: string | null;
  userId?: string | null;
  eventType: string;
  ipAddress?: string | null;
  metadata?: Record<string, unknown>;
}): Promise<void> {
  try {
    await db.insert(securityLogs).values({
      id: crypto.randomUUID(),
      orgId: params.orgId ?? null,
      userId: params.userId ?? null,
      eventType: params.eventType,
      ipAddress: params.ipAddress ?? null,
      metadataJson: params.metadata ?? null,
    });
  } catch (err) {
    console.error("[security-log] Failed to write security event:", err);
  }
}
