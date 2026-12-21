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

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      { userAgent: LINK_PREVIEWERS, allow: "/", disallow: ["/api/"] },
      { userAgent: "*", allow: ["/$", "/privacy$", "/help$"], disallow: "/" },
    ],
  };
}
