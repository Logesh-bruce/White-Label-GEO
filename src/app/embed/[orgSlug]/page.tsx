import { Suspense } from "react";
import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { organizations } from "@/db/schema";
import { EmbedWidgetClient } from "@/components/EmbedWidgetClient";

async function EmbedWidgetContent({
  params,
}: {
  params: Promise<{ orgSlug: string }>;
}) {
  const { orgSlug } = await params;

  if (!process.env.DATABASE_URL) {
    return (
      <EmbedWidgetClient
        orgSlug={orgSlug}
        brandName={orgSlug}
        brandLogoUrl={null}
        brandColor="#4f46e5"
        planTier="FREE_TEASER"
      />
    );
  }

  const [org] = await db
    .select({
      name: organizations.name,
      slug: organizations.slug,
      planTier: organizations.planTier,
      brandName: organizations.brandName,
      brandLogoUrl: organizations.brandLogoUrl,
      brandColor: organizations.brandColor,
    })
    .from(organizations)
    .where(eq(organizations.slug, orgSlug))
    .limit(1);

  if (!org) {
    notFound();
  }

  return (
    <EmbedWidgetClient
      orgSlug={org.slug}
      brandName={org.brandName || org.name}
      brandLogoUrl={org.brandLogoUrl}
      brandColor={org.brandColor || "#4f46e5"}
      planTier={org.planTier}
    />
  );
}

export default function EmbedWidgetPage({
  params,
}: {
  params: Promise<{ orgSlug: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-slate-950 text-xs text-slate-400">
          Loading AI search audit widget...
        </div>
      }
    >
      <EmbedWidgetContent params={params} />
    </Suspense>
  );
}
