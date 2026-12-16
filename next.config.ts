import type { NextConfig } from "next";

/**
 * Security headers for every page. A full script policy (CSP with nonces) is
 * left out: it would need per-request nonces for Next's inline scripts. These
 * directives don't touch scripts and are safe everywhere.
 */
const securityHeaders = [
  {
    key: "Content-Security-Policy",
    // No framing (clickjacking), no plugins, no <base> or form hijacking.
    value:
      "frame-ancestors 'none'; object-src 'none'; base-uri 'self'; form-action 'self'",
  },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
];

const nextConfig: NextConfig = {
  // End-to-end tests build a separate guest-only copy (see playwright.config.ts).
  distDir: process.env.NEXT_DIST_DIR || ".next",
  cacheComponents: true,
  partialPrefetching: true,
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
