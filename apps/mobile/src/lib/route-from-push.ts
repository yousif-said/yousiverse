import type { Href } from "expo-router";
import type { MediaType } from "./titles";

const MEDIUM_OF: Record<string, MediaType> = {
  movies: "movie",
  tv: "tv",
  games: "game",
  books: "book",
};

export function routeFromPush(data: unknown): Href | null {
  const path = (data as { path?: unknown } | null)?.path;
  if (typeof path !== "string") return null;
  if (path === "/notifications") return "/notifications";
  const [, segment, id] = /^\/(movies|tv|games|books)\/([^/]+)$/.exec(path) ?? [];
  const type = segment && MEDIUM_OF[segment];
  if (!type || !id) return null;
  return { pathname: "/title/[type]/[id]", params: { type, id } };
}
