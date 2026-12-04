"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogFooter,
  DialogTitle,
  DialogTrigger,
} from "@yousiverse/ui/components/dialog";
import Link from "next/link";
import { type ReactElement, useState } from "react";
import { useTRPC } from "@/trpc/client";
import { RatingDialControl } from "./rating-dial-control";

type Props = {
  episodeId: string;
  /** The episode's name, the dialog's heading. */
  name: string;
  /** Which episode it is: "Season 2, episode 4". */
  place: string;
  /** The episode's own page, for its reviews and everything else. */
  href: string;
  /** What opens the dialog: a button. */
  children: ReactElement;
};

/**
 * Rates one episode in a dialog, from a show's or a season's list of episodes, so rating a
 * run of them never leaves the page. It is the same dial as on the episode's page, and the
 * first rating marks the episode watched there too.
 */
export function EpisodeRating({ episodeId, name, place, href, children }: Props) {
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const target = { episodeId };
  const summary = useQuery({ ...trpc.ratings.summary.queryOptions({ target }), enabled: open });
  const bars = useQuery({ ...trpc.ratings.distribution.queryOptions({ target }), enabled: open });

  function changeOpen(next: boolean) {
    setOpen(next);
    // A rating saved here is read afresh the next time the dialog opens.
    if (!next) void queryClient.invalidateQueries(trpc.ratings.pathFilter());
  }

  const reviewsLink = (
    <Link className="btn btn--ghost mr-auto" href={href} prefetch={false}>
      Reviews and more
    </Link>
  );

  return (
    <Dialog open={open} onOpenChange={changeOpen}>
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent className="dialog--wide">
        <div>
          <span className="label">{place}</span>
          <DialogTitle style={{ marginTop: 4 }}>{name}</DialogTitle>
        </div>
        {summary.data && bars.data ? (
          <RatingDialControl
            key={summary.data.mine ?? "unrated"}
            target={target}
            initialValue={summary.data.mine}
            bars={bars.data}
            following={[]}
            average={summary.data.average}
            count={summary.data.count}
            alsoDone="Episode marked watched"
            keptBy={null}
            inDialog={{ aside: reviewsLink, onSaved: () => changeOpen(false) }}
          />
        ) : (
          <>
            {summary.isError || bars.isError ? (
              <p role="alert" className="error">
                The rating could not be loaded. Check your connection and try again.
              </p>
            ) : (
              <div className="dial dial--waiting" aria-busy="true" />
            )}
            <DialogFooter>
              {reviewsLink}
              <DialogClose asChild>
                <button type="button" className="btn btn--ghost">
                  Cancel
                </button>
              </DialogClose>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
