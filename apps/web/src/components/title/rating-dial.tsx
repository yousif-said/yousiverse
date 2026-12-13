import type { Target } from "@/lib/targets";
import { getQueryClient, trpc } from "@/trpc/server";
import { RatingDialControl } from "./rating-dial-control";

type Props = {
  target: Target;

  alsoDone: string;

  friends?: boolean;
};

export async function RatingDial({ target, alsoDone, friends = true }: Props) {
  const queryClient = getQueryClient();
  const [summary, bars, following, entry, reviews] = await Promise.all([
    queryClient.fetchQuery(trpc.ratings.summary.queryOptions({ target })),
    queryClient.fetchQuery(trpc.ratings.distribution.queryOptions({ target })),
    friends ? queryClient.fetchQuery(trpc.ratings.fromFollowing.queryOptions({ target })) : [],
    "mediaId" in target
      ? queryClient.fetchQuery(trpc.library.entry.queryOptions({ mediaId: target.mediaId }))
      : null,

    queryClient.fetchQuery(trpc.reviews.list.queryOptions({ target })),
  ]);

  return (
    <RatingDialControl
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
