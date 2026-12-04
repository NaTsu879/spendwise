import type { NextConfig } from "next";

// Where the Django API lives. Server-side only: the browser never sees this URL.
const API_ORIGIN = (process.env.API_ORIGIN ?? "http://localhost:8000").replace(/\/$/, "");

const nextConfig: NextConfig = {
  output: "standalone",
  // Django URLs end in a slash; don't let Next.js strip it before forwarding.
  skipTrailingSlashRedirect: true,
  async rewrites() {
    // Forward /api/* to Django so the browser only ever talks to one domain:
    // no CORS, and the httpOnly refresh-token cookie is first-party.
    return [
      { source: "/api/:path*/", destination: `${API_ORIGIN}/api/:path*/` },
      { source: "/api/:path*", destination: `${API_ORIGIN}/api/:path*` },
    ];
  },
};

export default nextConfig;
