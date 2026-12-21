import type { LibraryStatus } from "./library";
import type { MediaType } from "./media";

export const PROFILE_STEP = 60;
export const MAX_SHOWN = 3000;

export function shownFrom(value: unknown): number | undefined {
  const asked = typeof value === "string" ? Number(value) : Number.NaN;
  if (!Number.isInteger(asked) || asked <= PROFILE_STEP) return undefined;
  return Math.min(asked, MAX_SHOWN);
}

export const PROFILE_SORTS = ["rating", "recent", "title"] as const;
export type ProfileSort = (typeof PROFILE_SORTS)[number];
export const PROFILE_SORT_LABELS: Record<ProfileSort, string> = {
  rating: "Rating",
  recent: "Recent",
  title: "A to Z",
};
export const isProfileSort = (value: unknown): value is ProfileSort =>
  PROFILE_SORTS.includes(value as ProfileSort);

export function profilePath(
  username: string,
  type?: MediaType,
  status?: LibraryStatus,
  show?: number,
  asOthers?: boolean,
  sort?: ProfileSort,
): string {
  return profileAddress(username, { type, status, show, asOthers, sort });
}

type ProfileParams = {
  tab?: ProfileTab;
  type?: MediaType;
  status?: LibraryStatus;
  show?: number;
  asOthers?: boolean;
  sort?: ProfileSort;
};

function profileAddress(username: string, asked: ProfileParams): string {
  const params = new URLSearchParams();
  if (asked.tab && asked.tab !== "library") params.set("tab", asked.tab);
  if (asked.type) params.set("type", asked.type);
  if (asked.status) params.set("status", asked.status);
  if (asked.sort && asked.sort !== "rating") params.set("sort", asked.sort);
  if (asked.show) params.set("show", String(asked.show));
  if (asked.asOthers) params.set("view", "others");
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

export function profileTabPath(
  username: string,
  tab: ProfileTab,
  show?: number,
  asOthers?: boolean,
): string {
  return profileAddress(username, { tab, show, asOthers });
}

export function averageLabel(quarterPoints: number | null): string {
  return quarterPoints === null ? "–" : (quarterPoints / 4).toFixed(1);
}

export function histogramLabel(histogram: number[]): string {
  const bars = histogram.flatMap((count, halfPoints) =>
    count > 0 ? `${count} at ${halfPoints / 2}` : [],
  );
  return bars.length > 0 ? `Ratings from 0 to 10: ${bars.join(", ")}` : "No ratings yet";
}
