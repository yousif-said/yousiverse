import type { LibraryStatus } from "./library";
import type { MediaType } from "./media";

/** How many rows a long list on a profile shows at first, and each "Show more" adds. */
export const PROFILE_STEP = 60;
export const MAX_SHOWN = 3000;

/** The `show` choice from an address: more than the first step, or nothing. */
export function shownFrom(value: unknown): number | undefined {
  const asked = typeof value === "string" ? Number(value) : Number.NaN;
  if (!Number.isInteger(asked) || asked <= PROFILE_STEP) return undefined;
  return Math.min(asked, MAX_SHOWN);
}

/**
 * A person's profile, optionally with its library filtered and longer than at first.
 * `asOthers` is for its owner: the profile as everyone else sees it.
 */
export function profilePath(
  username: string,
  type?: MediaType,
  status?: LibraryStatus,
  show?: number,
  asOthers?: boolean,
  /** A genre, as an address names it: "science-fiction". */
  genre?: string,
): string {
  return profileAddress(username, { type, status, show, asOthers, genre });
}

type ProfileParams = {
  tab?: ProfileTab;
  type?: MediaType;
  status?: LibraryStatus;
  show?: number;
  asOthers?: boolean;
  genre?: string;
};

function profileAddress(username: string, asked: ProfileParams): string {
  const params = new URLSearchParams();
  if (asked.tab && asked.tab !== "library") params.set("tab", asked.tab);
  if (asked.type) params.set("type", asked.type);
  if (asked.status) params.set("status", asked.status);
  if (asked.genre) params.set("genre", asked.genre);
  if (asked.show) params.set("show", String(asked.show));
  if (asked.asOthers) params.set("view", "others");
  const path = `/u/${encodeURIComponent(username)}`;
  return params.size > 0 ? `${path}?${params}` : path;
}

/** The two lists of people a profile can open from its counts. */
export const PROFILE_PEOPLE_SIDES = ["followers", "following"] as const;
export type ProfilePeopleSide = (typeof PROFILE_PEOPLE_SIDES)[number];

export function isProfilePeopleSide(value: unknown): value is ProfilePeopleSide {
  return PROFILE_PEOPLE_SIDES.includes(value as ProfilePeopleSide);
}

/** A profile with one of its lists of people open over it. */
export function profilePeoplePath(username: string, side: ProfilePeopleSide): string {
  return `${profilePath(username)}?people=${side}`;
}

/** The sections of a profile, in the order its tabs show them. */
export const PROFILE_TABS = ["library", "reviews", "lists", "clubs"] as const;
export type ProfileTab = (typeof PROFILE_TABS)[number];

export function isProfileTab(value: unknown): value is ProfileTab {
  return PROFILE_TABS.includes(value as ProfileTab);
}

/** One section of a person's profile. The library is the profile's own address. */
export function profileTabPath(
  username: string,
  tab: ProfileTab,
  show?: number,
  asOthers?: boolean,
): string {
  return profileAddress(username, { tab, show, asOthers });
}

/** An average rating, kept in quarter points, to one decimal out of ten: "8.3". */
export function averageLabel(quarterPoints: number | null): string {
  return quarterPoints === null ? "–" : (quarterPoints / 4).toFixed(1);
}

/**
 * A rating histogram in words, for people who cannot see its bars: "2 at 7, 5 at 8.5".
 * `histogram` counts ratings per half point, from 0 up to 10.
 */
export function histogramLabel(histogram: number[]): string {
  const bars = histogram.flatMap((count, halfPoints) =>
    count > 0 ? `${count} at ${halfPoints / 2}` : [],
  );
  return bars.length > 0 ? `Ratings from 0 to 10: ${bars.join(", ")}` : "No ratings yet";
}
