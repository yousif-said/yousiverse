import { cache } from "react";
import { getSession, isSuspended } from "@/lib/session";
import type { Visibility } from "@/lib/visibility";
import { getQueryClient, trpc } from "@/trpc/server";

export type Me = {
  name: string;
  username: string | null;
  picture: string | null;
  needsSetup: boolean;
  defaultVisibility: Visibility | null;
  isReviewer: boolean;
  isOwner: boolean;
  collapsed: string[];
};

export type Viewer = Me & {
  openReports: number;
  clubs: { id: string; name: string; hue: number | null }[];
  lists: { id: string; name: string }[];
  alertsCameThrough: number;
  newFollowers: number;
  clubInvitations: number;
  newClubPosts: number;
  newRecommendations: number;
  newReplies: number;
  newLikes: number;
};

export const getMe = cache(async (): Promise<Me | null> => {
  if (!(await getSession()) || (await isSuspended())) return null;
  return getQueryClient().fetchQuery(trpc.home.me.queryOptions());
});

/** Counts, lists, and clubs too, which take longer: wait for it only where they are shown. */
export const getViewer = cache(async (): Promise<Viewer | null> => {
  if (!(await getSession()) || (await isSuspended())) return null;
  return getQueryClient().fetchQuery(trpc.home.shell.queryOptions());
});
