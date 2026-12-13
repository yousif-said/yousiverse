import { cache } from "react";
import { getSession } from "@/lib/session";
import type { Visibility } from "@/lib/visibility";
import { getQueryClient, trpc } from "@/trpc/server";

export type Viewer = {
  name: string;

  username: string | null;

  picture: string | null;

  needsSetup: boolean;

  defaultVisibility: Visibility | null;
  isReviewer: boolean;

  isOwner: boolean;

  openReports: number;
  clubs: { id: string; name: string; hue: number | null }[];

  lists: { id: string; name: string }[];

  alertsCameThrough: number;

  newFollowers: number;

  clubInvitations: number;

  newClubPosts: number;

  newRecommendations: number;

  newReplies: number;
};

export const getViewer = cache(async (): Promise<Viewer | null> => {
  if (!(await getSession())) return null;
  return getQueryClient().fetchQuery(trpc.home.shell.queryOptions());
});
