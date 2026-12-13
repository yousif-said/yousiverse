import { imageAt } from "@yousiverse/integrations/images";
import type { Metadata } from "next";
import { MEDIA, MEDIA_TYPES, type MediaType } from "./media";

type Art = { backdropUrl?: string | null; posterUrl?: string | null };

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

export function titleInPath(path: string): { type: MediaType; providerId: string } | null {
  const [, section, providerId] = path.split(/[/?#]/);
  const type = MEDIA_TYPES.find((candidate) => MEDIA[candidate].path === `/${section}`);
  return type && providerId ? { type, providerId: decodeURIComponent(providerId) } : null;
}

const SHARED_PAGES: Record<string, { title: string; description: string }> = {
  clubs: {
    title: "Join this club on Yousiverse",
    description: "Pick and discuss movies, shows, games, and books together.",
  },
  u: {
    title: "A profile on Yousiverse",
    description: "A library, ratings, reviews, and lists.",
  },
  lists: {
    title: "A list on Yousiverse",
    description: "Movies, shows, games, and books in one list.",
  },
  youniverses: {
    title: "A Youniverse on Yousiverse",
    description: "One story across movies, shows, games, and books.",
  },
};

export function sharedPageInPath(path: string): { title: string; description: string } | null {
  const [, section, id] = path.split(/[/?#]/);
  return (section && id && SHARED_PAGES[section]) || null;
}
