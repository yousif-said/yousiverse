import type { RouterOutputs } from "@yousiverse/api";
import type { IconName } from "@/components/ui/icon";

export type MediaType = RouterOutputs["media"]["shelf"][number]["type"];

type MediaInfo = {
  label: string;

  one: string;
  icon: IconName;

  singular: string;

  plural: string;
  color: string;

  accent: string;
  path: string;
};

export const MEDIA: Record<MediaType, MediaInfo> = {
  movie: {
    label: "Movies",
    one: "Movie",
    icon: "movie",
    singular: "Movie",
    plural: "movies",
    color: "bg-movie text-movie-foreground",
    accent: "accent-movie",
    path: "/movies",
  },
  tv: {
    label: "TV",
    one: "Show",
    icon: "tv",
    singular: "TV show",
    plural: "TV shows",
    color: "bg-tv text-tv-foreground",
    accent: "accent-tv",
    path: "/tv",
  },
  game: {
    label: "Games",
    one: "Game",
    icon: "game",
    singular: "Game",
    plural: "games",
    color: "bg-game text-game-foreground",
    accent: "accent-game",
    path: "/games",
  },
  book: {
    label: "Books",
    one: "Book",
    icon: "book",
    singular: "Book",
    plural: "books",
    color: "bg-book text-book-foreground",
    accent: "accent-book",
    path: "/books",
  },
};

export const MEDIA_TYPES = Object.keys(MEDIA) as MediaType[];

export function isMediaType(value: unknown): value is MediaType {
  return MEDIA_TYPES.includes(value as MediaType);
}

export function mediaPath(type: MediaType, providerId: string): string {
  return `${MEDIA[type].path}/${encodeURIComponent(providerId)}`;
}

export type SearchView = MediaType | "creators";

export function searchPath(query: string, type?: SearchView): string {
  const params = new URLSearchParams();
  if (query) params.set("q", query);
  if (type) params.set("type", type);
  return params.size > 0 ? `/search?${params}` : "/search";
}

export function userSearchPath(query: string): string {
  const text = query.trim().slice(0, 50);
  return text ? `/people?q=${encodeURIComponent(text)}` : "/people";
}
