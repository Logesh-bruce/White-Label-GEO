import type { NextConfig } from "next";

const STRICT_FRAME_HEADERS = [
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
];

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  images: {
    unoptimized: true,
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async headers() {
    return [
      {
        source: "/embed/:path*",
        headers: [
          {
            key: "Content-Security-Policy",
            value: "frame-ancestors *",
          },
        ],
      },
      {
        source: "/dashboard/:path*",
        headers: STRICT_FRAME_HEADERS,
      },
      {
        source: "/login",
        headers: STRICT_FRAME_HEADERS,
      },
      {
        source: "/signup",
        headers: STRICT_FRAME_HEADERS,
      },
    ];
  },
};

export default nextConfig;
