import type { Target } from "@/lib/targets";
import { getQueryClient, trpc } from "@/trpc/server";
import { RatingDialControl } from "./rating-dial-control";

type Props = {
  target: Target;
  /** What a first rating also does, told once it has: "Marked as watched". */
  alsoDone: string;
  /** Mark the ratings of people the viewer follows along the scale. Off for episodes. */
  friends?: boolean;
};

/** The rating instrument: your rating on a ruler laid over how everyone else rated. */
export async function RatingDial({ target, alsoDone, friends = true }: Props) {
  const queryClient = getQueryClient();
  const [summary, bars, following, entry, reviews] = await Promise.all([
    queryClient.fetchQuery(trpc.ratings.summary.queryOptions({ target })),
    queryClient.fetchQuery(trpc.ratings.distribution.queryOptions({ target })),
    friends ? queryClient.fetchQuery(trpc.ratings.fromFollowing.queryOptions({ target })) : [],
    "mediaId" in target
      ? queryClient.fetchQuery(trpc.library.entry.queryOptions({ mediaId: target.mediaId }))
      : null,
    // The same answer the reviews below the dial are drawn from.
    queryClient.fetchQuery(trpc.reviews.list.queryOptions({ target })),
  ]);

  return (
    <RatingDialControl
      // The status control can rate too; a rating that changed elsewhere starts the dial afresh.
      key={summary.mine ?? "unrated"}
      target={target}
      initialValue={summary.mine}
      bars={bars}
      following={following}
      average={summary.average}
      count={summary.count}
      alsoDone={alsoDone}
      keptBy={reviews.mine ? "review" : entry?.status === "finished" ? "status" : null}
    />
  );
}
