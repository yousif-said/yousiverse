import { imageAt } from "@yousiverse/integrations/images";
import type { Metadata } from "next";
import { MEDIA, MEDIA_TYPES, type MediaType } from "./media";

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

/**
 * The title an address inside the app is about, if it is about one: its own page, or one of its
 * seasons or episodes. The sign-in page uses it to show a shared link's artwork to someone who
 * has not signed in yet.
 */
export function titleInPath(path: string): { type: MediaType; providerId: string } | null {
  const [, section, providerId] = path.split(/[/?#]/);
  const type = MEDIA_TYPES.find((candidate) => MEDIA[candidate].path === `/${section}`);
  return type && providerId ? { type, providerId: decodeURIComponent(providerId) } : null;
}
