import type { MetadataRoute } from "next";

const LINK_PREVIEWERS = [
  "facebookexternalhit",
  "Twitterbot",
  "Slackbot",
  "Discordbot",
  "LinkedInBot",
  "WhatsApp",
  "TelegramBot",
  "Applebot",
];

// What a search engine needs beside the pages: the logo it shows, and what the pages are drawn with.
const DRAWN_WITH = [
  "/favicon.ico$",
  "/icon.svg",
  "/apple-icon",
  "/icons/",
  "/manifest.webmanifest$",
  "/preview$",
  "/_next/static/",
];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      { userAgent: LINK_PREVIEWERS, allow: "/", disallow: ["/api/"] },
      { userAgent: "*", allow: ["/$", "/privacy$", "/help$", ...DRAWN_WITH], disallow: "/" },
    ],
  };
}
