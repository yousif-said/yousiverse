import type { MetadataRoute } from "next";

/** The fetchers that draw a link's preview when someone shares it in a chat or a feed. */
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

/**
 * Crawlers stay out of title pages and search: there are millions of possible addresses, and
 * nothing a crawler would find there is ours to be found for. The fetchers that draw a shared
 * link's preview may read the one page they were sent; a signed-out visit reads stored data only.
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      { userAgent: LINK_PREVIEWERS, allow: "/", disallow: ["/api/", "/search"] },
      {
        userAgent: "*",
        disallow: ["/movies/", "/tv/", "/games/", "/books/", "/search", "/api/"],
      },
    ],
  };
}
