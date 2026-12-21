import { withSentryConfig } from "@sentry/nextjs/config";
import type { NextConfig } from "next";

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
  poweredByHeader: false,
  experimental: {
    staleTimes: {
      dynamic: 30,
      static: 60,
    },
  },
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
  devIndicators: { position: "bottom-right" },
  transpilePackages: [
    "@yousiverse/api",
    "@yousiverse/auth",
    "@yousiverse/db",
    "@yousiverse/email",
    "@yousiverse/integrations",
    "@yousiverse/ui",
  ],
  async redirects() {
    return [
      { source: "/feed", destination: "/people", permanent: true },
      { source: "/alerts", destination: "/notifications", permanent: true },
      { source: "/account", destination: "/settings", permanent: true },
      { source: "/account/:path*", destination: "/settings/:path*", permanent: true },
    ];
  },
};

export default withSentryConfig(nextConfig, {
  org: process.env.SENTRY_ORG,
  project: process.env.SENTRY_PROJECT,
  authToken: process.env.SENTRY_AUTH_TOKEN,
  silent: !process.env.CI,
  telemetry: false,
});
