import { withSentryConfig } from "@sentry/nextjs/config";
import type { NextConfig } from "next";

// What a page may load and who may frame it. Next's own inline scripts need 'unsafe-inline'; what
// this stops is anything loaded from elsewhere. Artwork comes from many providers, so any https image
// is allowed. React needs to evaluate code in development only.
const isDevelopment = process.env.NODE_ENV === "development";
const contentSecurityPolicy = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDevelopment ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https:",
  `connect-src 'self' https://*.sentry.io${isDevelopment ? " ws:" : ""}`,
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: contentSecurityPolicy },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
];

const nextConfig: NextConfig = {
  // Says nothing useful to a visitor, and something to an attacker.
  poweredByHeader: false,
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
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
  // Settings used to be called Account, and People and Feed used to be apart. Old emails and
  // bookmarks still point there.
  async redirects() {
    return [
      { source: "/feed", destination: "/people", permanent: true },
      // Only the page itself: the unsubscribe link in alert emails stays where it is.
      { source: "/alerts", destination: "/notifications", permanent: true },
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
