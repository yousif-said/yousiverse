export type CreatorKind = "person" | "author";

export { creatorLine, tradeOf } from "@yousiverse/api/words";

export function creatorPath(kind: CreatorKind, id: string): string {
  return `/creators/${kind}/${encodeURIComponent(id)}`;
}

export function personPath(id: string): string {
  return creatorPath("person", id);
}

export function authorPath(keyOrName: string): string {
  return creatorPath("author", keyOrName);
}

export const AUTHOR_KEY = /^OL\d{1,12}A$/;

export const ROLES = [
  { slug: "directing", label: "Directing" },
  { slug: "writing", label: "Writing" },
  { slug: "acting", label: "Acting" },
  { slug: "producing", label: "Producing" },
] as const;
export type Role = (typeof ROLES)[number]["slug"];

export function lineOfWork(role: string): Role {
  if (role === "Cast" || role.startsWith("as ")) return "acting";
  if (role === "Director") return "directing";
  if (role.endsWith("Producer")) return "producing";
  return "writing";
}

export const JOB_LABELS = {
  creator: "Creator",
  director: "Director",
  writer: "Writer",
  producer: "Producer",
  cast: "Cast",
  author: "Author",
} as const;
