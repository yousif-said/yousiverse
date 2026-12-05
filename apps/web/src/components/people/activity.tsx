import Link from "next/link";
import { Fragment } from "react";
import { byDay } from "@/components/together/by-day";
import { Post } from "@/components/together/post";
import { Icon } from "@/components/ui/icon";
import { agoLabel } from "@/lib/days";
import { getQueryClient, trpc } from "@/trpc/server";

/** What the people the viewer follows did, a day at a time, newest first. */
export async function Activity({ before }: { before: string | undefined }) {
  const feed = await getQueryClient().fetchQuery(trpc.feed.following.queryOptions({ before }));

  return (
    <>
      {before && (
        <div className="note mb-6">
          <Icon name="clock" />
          <span>
            Showing older activity.{" "}
            <Link className="link" href="/people">
              Back to the newest
            </Link>
          </span>
        </div>
      )}
      {feed.items.length === 0 && (
        <div className="empty">
          {before ? (
            <p>Nothing older than this.</p>
          ) : feed.followedCount === 0 ? (
            <p>Follow people to see their activity</p>
          ) : (
            <p>Nothing from the people you follow yet.</p>
          )}
        </div>
      )}
      {byDay(feed.items).map(({ day, items }) => (
        <Fragment key={day}>
          <h2 className="label feed__day">{agoLabel(day)}</h2>
          <ul>
            {items.map((item) => (
              <Post key={`${item.kind}-${item.id}`} item={item} />
            ))}
          </ul>
        </Fragment>
      ))}
      {feed.olderThan && (
        <Link
          className="btn btn--soft mt-6"
          href={`/people?before=${encodeURIComponent(feed.olderThan)}#people-activity`}
        >
          Older activity
        </Link>
      )}
    </>
  );
}
