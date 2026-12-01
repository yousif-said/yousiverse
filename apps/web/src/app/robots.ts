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
 * The app is for people with an account, so there is nothing inside for a crawler: only the
 * front door, the privacy page, and the help page are theirs to read. The fetchers that draw a
 * shared link's preview may follow the one link they were sent, which takes them to the sign-in
 * page.
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      { userAgent: LINK_PREVIEWERS, allow: "/", disallow: ["/api/"] },
      { userAgent: "*", allow: ["/$", "/privacy$", "/help$"], disallow: "/" },
    ],
  };
}
