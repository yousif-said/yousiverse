import { cache } from "react";
import { getSession } from "@/lib/session";
import type { Visibility } from "@/lib/visibility";
import { getQueryClient, trpc } from "@/trpc/server";

/** What the shell shows about the signed-in person, on every page. */
export type Viewer = {
  name: string;
  /** Null until they choose one. */
  username: string | null;
  /** Their picture, for `Avatar`. Null for initials. */
  picture: string | null;
  /** True until they have given a first name and chosen a username. */
  needsSetup: boolean;
  /** Who sees what they add unless they say otherwise. Null until their first save asks. */
  defaultVisibility: Visibility | null;
  isReviewer: boolean;
  /** May also choose the reviewers. */
  isOwner: boolean;
  /** Reports waiting to be read. Zero for anyone who is not a reviewer. */
  openReports: number;
  clubs: { id: string; name: string; hue: number | null }[];
  /** Their own lists, by name. */
  lists: { id: string; name: string }[];
  /** Alerts that have come through and are still listed. */
  alertsCameThrough: number;
  /** People who followed them since they last looked at their alerts. */
  newFollowers: number;
  /** Clubs a friend has invited them to, waiting for an answer. */
  clubInvitations: number;
  /** Discussions in their clubs with posts by others, and new current picks, since they last looked. */
  newClubPosts: number;
  /** Titles friends recommended to them that they have not been shown. */
  newRecommendations: number;
  /** Replies under their reviews that they have not been shown. */
  newReplies: number;
};

/** The signed-in person as the shell needs them, or null for a visitor. */
export const getViewer = cache(async (): Promise<Viewer | null> => {
  if (!(await getSession())) return null;
  return getQueryClient().fetchQuery(trpc.home.shell.queryOptions());
});
