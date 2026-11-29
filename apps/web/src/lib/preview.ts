import { imageAt } from "@yousiverse/integrations/images";
import type { Metadata } from "next";

type Art = { backdropUrl?: string | null; posterUrl?: string | null };

/**
 * What a shared link to a page shows in a chat or a feed: the page's name, a line about it,
 * and its artwork. A wide image fills the preview; a poster sits beside the words.
 */
export function previewOf(
  title: string,
  description: string | null | undefined,
  art: Art | undefined,
): Pick<Metadata, "openGraph" | "twitter"> {
  const wide = art?.backdropUrl ? imageAt(art.backdropUrl, "large") : null;
  const image = wide ?? (art?.posterUrl ? imageAt(art.posterUrl, "large") : null);
  const words = { title, description: description ?? undefined };
  if (!image) return { openGraph: { ...words, siteName: "Yousiverse", images: ["/preview"] } };
  return {
    openGraph: { ...words, siteName: "Yousiverse", images: [image] },
    twitter: { card: wide ? "summary_large_image" : "summary", ...words, images: [image] },
  };
}
