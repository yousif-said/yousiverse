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

type Reviewed = {
  type: MediaType;
  providerId: string;
  seasonNumber: number | null;
  episodeNumber: number | null;
};

/** Where one review is shown: on its title's page, or its episode's. `replies` arrives with its replies open. */
export function reviewPath(reviewed: Reviewed, reviewId: string, replies = false): string {
  const title = mediaPath(reviewed.type, reviewed.providerId);
  const page =
    reviewed.episodeNumber === null
      ? title
      : `${title}/seasons/${reviewed.seasonNumber}/episodes/${reviewed.episodeNumber}`;
  return `${page}#${replies ? "replies" : "review"}-${reviewId}`;
}

export type SearchView = "titles" | MediaType | "creators";

export function isSearchView(value: unknown): value is SearchView {
  return value === "titles" || value === "creators" || isMediaType(value);
}

export function searchPath(query: string, type?: SearchView): string {
  const params = new URLSearchParams();
  if (query) params.set("q", query);
  // Words with no kind beside them are a search of every title.
  if (type && !(type === "titles" && query)) params.set("type", type);
  return params.size > 0 ? `/search?${params}` : "/search";
}

export function userSearchPath(query: string): string {
  const text = query.trim().slice(0, 50);
  return text ? `/people?q=${encodeURIComponent(text)}` : "/people";
}
