import type { MetadataRoute } from "next";

const BASE_URL = (
  process.env.NEXT_PUBLIC_APP_URL || "https://geoauditstudio.com"
).replace(/\/+$/, "");

export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();

  const routes: Array<{
    path: string;
    changeFrequency: MetadataRoute.Sitemap[number]["changeFrequency"];
    priority: number;
  }> = [
    { path: "/", changeFrequency: "weekly", priority: 1.0 },
    { path: "/tools", changeFrequency: "weekly", priority: 0.9 },
    {
      path: "/tools/llms-txt-generator",
      changeFrequency: "weekly",
      priority: 0.85,
    },
    { path: "/tools/ai-bot-checker", changeFrequency: "weekly", priority: 0.85 },
    { path: "/tools/schema-checker", changeFrequency: "weekly", priority: 0.85 },
    {
      path: "/tools/citability-grader",
      changeFrequency: "weekly",
      priority: 0.85,
    },
    {
      path: "/tools/geo-roi-calculator",
      changeFrequency: "monthly",
      priority: 0.8,
    },
    { path: "/privacy", changeFrequency: "monthly", priority: 0.4 },
    { path: "/login", changeFrequency: "monthly", priority: 0.5 },
    { path: "/signup", changeFrequency: "monthly", priority: 0.6 },
  ];

  return routes.map((route) => ({
    url: `${BASE_URL}${route.path}`,
    lastModified: now,
    changeFrequency: route.changeFrequency,
    priority: route.priority,
  }));
}
