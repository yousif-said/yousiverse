import type { IconName } from "@/components/ui/icon";
import { isSearchView, MEDIA, MEDIA_TYPES, type SearchView } from "./media";

export type SearchKind = SearchView | "users";

export const SEARCH_KINDS: { kind: SearchKind; label: string; icon?: IconName }[] = [
  { kind: "titles", label: "All titles" },
  ...MEDIA_TYPES.map((type) => ({ kind: type, label: MEDIA[type].label, icon: MEDIA[type].icon })),
  { kind: "creators", label: "Creators" },
  { kind: "users", label: "Users" },
];

export const SEARCH_PLACEHOLDERS: Record<SearchKind, string> = {
  titles: "Search titles",
  movie: "Search movies",
  tv: "Search TV shows",
  game: "Search games",
  book: "Search books",
  creators: "Search creators",
  users: "Search users",
};

/** What the search box says while it is shut. */
export const CHOOSE_FIRST = "Pick one above to start";

/** Leads to the top of the People page, with its search box ready to type in. */
export const USERS_BOX = "#top";

const KEY = "yousiverse:searching-for";
const listeners = new Set<() => void>();

/** What was last searched for, kept until the tab closes so it is asked once a visit. */
export const searchingFor = {
  get(): SearchView | undefined {
    const kept = sessionStorage.getItem(KEY);
    return isSearchView(kept) ? kept : undefined;
  },
  set(view: SearchView) {
    sessionStorage.setItem(KEY, view);
    for (const listener of listeners) listener();
  },
  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
};
