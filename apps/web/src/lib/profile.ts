import { addFilters, type LibraryFilters } from "./library-view";

/** Where a profile's tabs begin, so a link can lead straight to its library. */
export const LIBRARY_ID = "library";

export const PROFILE_STEP = 60;
export const MAX_SHOWN = 3000;

export function shownFrom(value: unknown): number | undefined {
  const asked = typeof value === "string" ? Number(value) : Number.NaN;
  if (!Number.isInteger(asked) || asked <= PROFILE_STEP) return undefined;
  return Math.min(asked, MAX_SHOWN);
}

type ProfileParams = LibraryFilters & {
  tab?: ProfileTab;
  show?: number;
  asOthers?: boolean;
};

export function profilePath(username: string, asked: ProfileParams = {}): string {
  const { tab, show, asOthers, ...filters } = asked;
  const params = new URLSearchParams();
  if (tab && tab !== "library") params.set("tab", tab);
  addFilters(params, filters);
  if (show) params.set("show", String(show));
  if (asOthers) params.set("view", "others");
  const path = `/u/${encodeURIComponent(username)}`;
  return params.size > 0 ? `${path}?${params}` : path;
}

export const PROFILE_PEOPLE_SIDES = ["followers", "following"] as const;
export type ProfilePeopleSide = (typeof PROFILE_PEOPLE_SIDES)[number];

export function isProfilePeopleSide(value: unknown): value is ProfilePeopleSide {
  return PROFILE_PEOPLE_SIDES.includes(value as ProfilePeopleSide);
}

export function profilePeoplePath(username: string, side: ProfilePeopleSide): string {
  return `${profilePath(username)}?people=${side}`;
}

export const PROFILE_TABS = ["library", "reviews", "lists", "clubs"] as const;
export type ProfileTab = (typeof PROFILE_TABS)[number];

export function isProfileTab(value: unknown): value is ProfileTab {
  return PROFILE_TABS.includes(value as ProfileTab);
}

export function histogramLabel(histogram: number[]): string {
  const bars = histogram.flatMap((count, halfPoints) =>
    count > 0 ? `${count} at ${halfPoints / 2}` : [],
  );
  return bars.length > 0 ? `Ratings from 0 to 10: ${bars.join(", ")}` : "No ratings yet";
}
