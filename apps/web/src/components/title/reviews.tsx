import type { RouterOutputs } from "@yousiverse/api";
import { cn } from "cn";
import { MemberName } from "@/components/member-name";
import { ReportReview } from "@/components/safety/report-review";
import { Avatar } from "@/components/ui/avatar";
import { Icon } from "@/components/ui/icon";
import { agoLabel, dayOf } from "@/lib/days";
import { formatRating, pluralize } from "@/lib/format";
import type { Target } from "@/lib/targets";
import { getQueryClient, trpc } from "@/trpc/server";
import { MyReview } from "./my-review";
import { ReviewForm } from "./review-form";
import { ReviewReplies } from "./review-replies";
import { Spoiler } from "./spoiler";

type Review = RouterOutputs["reviews"]["list"]["others"][number];

/** The day a review was posted, as the list shows it: "Yesterday", "Nov 3". */
const postedOn = (createdAt: Review["createdAt"]) => agoLabel(dayOf(new Date(createdAt)));

type Props = {
  target: Target;
  /** What the section is called, for screen readers. Defaults to "Reviews". */
  heading?: string;
  /** A line under the composer, such as "Episode reviews are separate from the show's." */
  hint?: string;
};

/**
 * The viewer's own review of a title or an episode, or the box to write one, and everyone else's
 * behind one line that opens them, so a long list never pushes the rest of the page away.
 */
export async function Reviews({ target, heading = "Reviews", hint }: Props) {
  const queryClient = getQueryClient();
  const [{ mine, others }, me, { mine: rating }] = await Promise.all([
    queryClient.fetchQuery(trpc.reviews.list.queryOptions({ target })),
    queryClient.fetchQuery(trpc.profiles.me.queryOptions()),
    queryClient.fetchQuery(trpc.ratings.summary.queryOptions({ target })),
  ]);
  const placeholder = "episodeId" in target ? "What did you think of this one?" : "Write a review";

  return (
    <section aria-labelledby="reviews-h">
      <h2 className="sr-only" id="reviews-h">
        {heading}
      </h2>
      {mine ? (
        <MyReview
          target={target}
          username={me.username}
          name={me.name}
          picture={me.picture}
          review={mine}
          when={postedOn(mine.createdAt)}
          placeholder={placeholder}
        />
      ) : (
        <ReviewForm
          target={target}
          username={me.username}
          name={me.name}
          picture={me.picture}
          placeholder={placeholder}
          hint={hint}
          rated={rating !== null}
        />
      )}
      {others.length === 0 ? (
        <p className="hint others__none">
          {mine ? "Nobody else has reviewed this yet." : "Nobody has reviewed this yet."}
        </p>
      ) : (
        <details className="others">
          <summary>
            <span className="avs">
              {others.slice(0, 3).map((review) => (
                <Avatar
                  key={review.id}
                  username={review.author}
                  name={review.authorName}
                  picture={review.authorPicture}
                  size={26}
                />
              ))}
            </span>
            <b>{pluralize(others.length, "review")} from other users</b>
            <Icon name="chev-d" size="sm" />
          </summary>
          <ul>
            {others.map((review) => (
              <ReviewItem key={review.id} review={review} />
            ))}
          </ul>
        </details>
      )}
    </section>
  );
}

/** One person's review: who, when, what they rated it, and what they wrote. */
function ReviewItem({ review }: { review: Review }) {
  return (
    <li className={cn("review", review.following && "review--friend")}>
      <Avatar
        username={review.author}
        name={review.authorName}
        picture={review.authorPicture}
        size={40}
      />
      <div>
        <div className="review__who">
          <MemberName username={review.author} />
          {review.following && (
            <>
              {" "}
              <span className="chip" style={{ marginLeft: 6 }}>
                Following
              </span>
            </>
          )}
          {review.spoiler && (
            <>
              {" "}
              <span className="chip" style={{ marginLeft: 6 }}>
                Spoilers
              </span>
            </>
          )}
        </div>
        <div className="review__when">{postedOn(review.createdAt)}</div>
      </div>
      <div className="review__num">
        {review.rating !== null && (
          <>
            <span className="sr-only">Rated </span>
            {formatRating(review.rating)}
            <span className="sr-only"> out of 10</span>
          </>
        )}
      </div>
      <p className="review__body">
        <Spoiler kept={review.kept}>{review.body}</Spoiler>
      </p>
      <div className="review__body review__foot">
        <ReviewReplies
          reviewId={review.id}
          count={review.replies}
          author={review.authorName ?? review.author}
        />
        {review.author && (
          <ReportReview reviewId={review.id} author={review.authorName ?? review.author} />
        )}
      </div>
    </li>
  );
}
