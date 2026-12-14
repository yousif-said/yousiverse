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
import type { RatingTarget } from "@/lib/targets";
import { useTRPC } from "@/trpc/client";
import { RatingDialControl } from "./rating-dial-control";

type Props = {
  target: Exclude<RatingTarget, { mediaId: string }>;
  name: string;
  place: string;
  href?: string;
  stayAt?: string;
  children: ReactElement;
};

export function RatingInDialog({ target, name, place, href, stayAt, children }: Props) {
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const summary = useQuery({ ...trpc.ratings.summary.queryOptions({ target }), enabled: open });
  const bars = useQuery({ ...trpc.ratings.distribution.queryOptions({ target }), enabled: open });

  function changeOpen(next: boolean) {
    setOpen(next);
    if (next && stayAt) window.history.replaceState(null, "", stayAt);
    if (!next) void queryClient.invalidateQueries(trpc.ratings.pathFilter());
  }

  const reviewsLink = href && (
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
            alsoDone="Rating saved"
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
