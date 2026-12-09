import type { MetadataRoute } from "next";

const BASE_URL = (
  process.env.NEXT_PUBLIC_APP_URL || "https://geoauditstudio.com"
).replace(/\/+$/, "");

const ALLOWED_PATHS = ["/", "/tools/", "/privacy"];
const DISALLOWED_PATHS = ["/dashboard", "/dashboard/", "/api/"];

export default function robots(): MetadataRoute.Robots {
  const userAgents = [
    "Googlebot",
    "GPTBot",
    "OAI-SearchBot",
    "ClaudeBot",
    "PerplexityBot",
    "*",
  ];

  return {
    rules: userAgents.map((userAgent) => ({
      userAgent,
      allow: ALLOWED_PATHS,
      disallow: DISALLOWED_PATHS,
    })),
    sitemap: `${BASE_URL}/sitemap.xml`,
  };
}
