import type { LibraryStatus } from "@/lib/library";
import { getQueryClient, trpc } from "@/trpc/server";

export type Marks = {
  status: Map<string, LibraryStatus>;

  rating: Map<string, number>;
};

export async function getMarks(mediaIds: string[]): Promise<Marks> {
  const ids = [...new Set(mediaIds)];
  if (ids.length === 0) return { status: new Map(), rating: new Map() };
  const queryClient = getQueryClient();
  const [statuses, ratings] = await Promise.all([
    queryClient.fetchQuery(trpc.library.statuses.queryOptions({ mediaIds: ids })),
    queryClient.fetchQuery(trpc.ratings.mine.queryOptions({ mediaIds: ids })),
  ]);
  return {
    status: new Map(statuses.map((entry) => [entry.mediaId, entry.status])),
    rating: new Map(ratings.map((rating) => [rating.mediaId, rating.value])),
  };
}
