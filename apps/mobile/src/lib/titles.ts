import type { RouterOutputs } from "@yousiverse/api";
import type { Href } from "expo-router";

export type MediaType = RouterOutputs["media"]["shelf"][number]["type"];
export type LibraryStatus = NonNullable<RouterOutputs["library"]["entry"]>["status"];
export type Visibility = NonNullable<RouterOutputs["library"]["entry"]>["visibility"];

export type TitleArt = {
  type: MediaType;
  providerId: string;
  title: string;
  posterUrl: string | null;
  backdropUrl?: string | null;
  artHue?: number | null;
  artSaturation?: number | null;
  posterAspect?: number | null;
};

export const MEDIUM_LABELS: Record<MediaType, string> = {
  movie: "Movie",
  tv: "TV show",
  game: "Game",
  book: "Book",
};

/** The year a title came out, or "TBA" for one nobody has given a date. */
export function yearOf(title: { type: MediaType; releaseYear?: number | null }): string | null {
  if (title.releaseYear) return String(title.releaseYear);
  return title.releaseYear === null && title.type !== "book" ? "TBA" : null;
}

export const counted = (count: number, noun: string) =>
  `${count.toLocaleString("en-US")} ${noun}${count === 1 ? "" : "s"}`;

const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));

export function ratioOf(title: Pick<TitleArt, "type" | "posterAspect">): number {
  switch (title.type) {
    case "movie":
      return 0.667;
    case "tv":
      return 1.778;
    case "game":
      return 0.75;
    case "book":
      return title.posterAspect ? clamp(title.posterAspect / 1000, 0.56, 0.8) : 0.66;
  }
}

export function toneOf(title: Pick<TitleArt, "artHue" | "artSaturation">): string | null {
  if (title.artHue == null) return null;
  return `hsl(${title.artHue} ${clamp(title.artSaturation ?? 0, 22, 78) * 0.7}% 22%)`;
}

export function titleHref(title: Pick<TitleArt, "type" | "providerId">): Href {
  return { pathname: "/title/[type]/[id]", params: { type: title.type, id: title.providerId } };
}

export function isMediaType(value: unknown): value is MediaType {
  return value === "movie" || value === "tv" || value === "game" || value === "book";
}
