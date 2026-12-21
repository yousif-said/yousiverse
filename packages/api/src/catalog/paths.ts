import type { MediaType } from "@yousiverse/db/schema";

export const PATH_SEGMENTS = {
  movie: "movies",
  tv: "tv",
  game: "games",
  book: "books",
} as const satisfies Record<MediaType, string>;

export function titlePath(type: MediaType, providerId: string): string {
  return `/${PATH_SEGMENTS[type]}/${encodeURIComponent(providerId)}`;
}
