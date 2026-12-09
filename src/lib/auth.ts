import crypto from "node:crypto";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { organization } from "better-auth/plugins";
import { asc, eq } from "drizzle-orm";
import { db } from "@/db";
import * as schema from "@/db/schema";

const BUILD_SAFE_SECRET =
  process.env.BETTER_AUTH_SECRET ||
  "build-time-placeholder-do-not-use-in-prod";

const BASE_URL =
  process.env.BETTER_AUTH_URL ||
  process.env.NEXT_PUBLIC_APP_URL ||
  "http://localhost:3000";

function buildWorkspaceSlug(
  name?: string | null,
  email?: string | null
): string {
  const rawBase =
    name?.trim() || (email ? email.split("@")[0] : "") || "workspace";
  const normalized = rawBase
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 32);
  const base = normalized || "workspace";
  const suffix = crypto.randomBytes(3).toString("hex");
  return `${base}-${suffix}`;
}

function buildWorkspaceName(
  name?: string | null,
  email?: string | null
): string {
  const trimmedName = name?.trim();
  if (trimmedName) {
    return `${trimmedName}'s Workspace`;
  }
  const emailPrefix = email?.split("@")[0]?.trim();
  if (emailPrefix) {
    return `${emailPrefix}'s Workspace`;
  }
  return "My Workspace";
}

/**
 * Better Auth server instance configured with Drizzle (PostgreSQL),
 * multi-tenant Organizations, India DPDP marketing consent field,
 * and automatic workspace provisioning on user signup.
 */
export const auth = betterAuth({
  secret: BUILD_SAFE_SECRET,
  baseURL: BASE_URL,
  database: drizzleAdapter(db, {
    provider: "pg",
    schema,
    usePlural: true,
  }),
  emailAndPassword: {
    enabled: true,
  },
  user: {
    additionalFields: {
      marketingConsent: {
        type: "boolean",
        required: false,
        defaultValue: false,
        input: true,
      },
    },
  },
  plugins: [organization(), nextCookies()],
  databaseHooks: {
    user: {
      create: {
        after: async (user) => {
          const existingMembership = await db
            .select({ id: schema.members.id })
            .from(schema.members)
            .where(eq(schema.members.userId, user.id))
            .limit(1);

          if (existingMembership.length > 0) {
            return;
          }

          const orgId = crypto.randomUUID();
          const memberId = crypto.randomUUID();

          await db.insert(schema.organizations).values({
            id: orgId,
            name: buildWorkspaceName(user.name, user.email),
            slug: buildWorkspaceSlug(user.name, user.email),
            planTier: "FREE_TEASER",
          });

          await db.insert(schema.members).values({
            id: memberId,
            organizationId: orgId,
            userId: user.id,
            role: "owner",
          });
        },
      },
    },
    session: {
      create: {
        before: async (session) => {
          if (session.activeOrganizationId) {
            return;
          }

          const [membership] = await db
            .select({ organizationId: schema.members.organizationId })
            .from(schema.members)
            .where(eq(schema.members.userId, session.userId))
            .orderBy(asc(schema.members.createdAt))
            .limit(1);

          if (!membership) {
            return;
          }

          return {
            data: {
              ...session,
              activeOrganizationId: membership.organizationId,
            },
          };
        },
      },
    },
  },
});

export type AuthSession = typeof auth.$Infer.Session;
