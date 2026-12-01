import { withSentryConfig } from "@sentry/nextjs/config";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The sidebar's foot is at the bottom left, where the development badge would cover it.
  devIndicators: { position: "bottom-right" },
  transpilePackages: [
    "@yousiverse/api",
    "@yousiverse/auth",
    "@yousiverse/db",
    "@yousiverse/email",
    "@yousiverse/integrations",
    "@yousiverse/ui",
  ],
  // Settings used to be called Account. Old emails and bookmarks still point there.
  async redirects() {
    return [
      { source: "/account", destination: "/settings", permanent: true },
      { source: "/account/:path*", destination: "/settings/:path*", permanent: true },
    ];
  },
};

// Uploads source maps at build time, so a report names the real file and line. That needs the
// three SENTRY_ values, which only Vercel has; without them the build goes ahead without it.
export default withSentryConfig(nextConfig, {
  org: process.env.SENTRY_ORG,
  project: process.env.SENTRY_PROJECT,
  authToken: process.env.SENTRY_AUTH_TOKEN,
  silent: !process.env.CI,
  telemetry: false,
});
