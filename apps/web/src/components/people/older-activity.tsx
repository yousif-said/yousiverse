"use client";

import { useQueryClient } from "@tanstack/react-query";
import type { RouterOutputs } from "@yousiverse/api";
import { Fragment, useState } from "react";
import { byDay } from "@/components/together/by-day";
import { Post } from "@/components/together/post";
import { agoLabel } from "@/lib/days";
import { useTRPC } from "@/trpc/client";

type FeedItem = RouterOutputs["feed"]["following"]["items"][number];

type Props = {
  initialCursor: string;
};

export function OlderActivity({ initialCursor }: Props) {
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const [cursor, setCursor] = useState<string | null>(initialCursor);
  const [items, setItems] = useState<FeedItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);

  async function loadMore() {
    if (!cursor || loading) return;
    setLoading(true);
    setFailed(false);
    try {
      const next = await queryClient.fetchQuery(
        trpc.feed.following.queryOptions({ before: cursor }),
      );
      setItems((prev) => [...prev, ...next.items]);
      setCursor(next.olderThan);
    } catch {
      setFailed(true);
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      {byDay(items).map(({ day, items: dayItems }) => (
        <Fragment key={day}>
          <h2 className="label feed__day">{agoLabel(day)}</h2>
          <ul>
            {dayItems.map((item) => (
              <Post key={`${item.kind}-${item.id}`} item={item} />
            ))}
          </ul>
        </Fragment>
      ))}
      {cursor && (
        <button
          type="button"
          className="btn btn--soft mt-6"
          onClick={loadMore}
          disabled={loading}
          aria-busy={loading}
        >
          {loading ? "Loading…" : "Older activity"}
        </button>
      )}
      {failed && (
        <p role="alert" className="error">
          Couldn't load older activity. Try again.
        </p>
      )}
    </>
  );
}
