import type { MetadataRoute } from "next";

/**
 * Crawlers stay out of title pages and search: there are millions of possible addresses, and
 * nothing a crawler would find there is ours to be found for.
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      disallow: ["/movies/", "/tv/", "/games/", "/books/", "/search", "/api/"],
    },
  };
}
