"use client";

import { useMutation } from "@tanstack/react-query";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogTitle,
} from "@yousiverse/ui/components/dialog";
import { cn } from "cn";
import { useId, useState } from "react";
import { beforeFirstSave } from "@/components/ui/first-save";
import { toast } from "@/components/ui/toast";
import { formatRating } from "@/lib/format";
import { type LibraryStatus, statusLabel } from "@/lib/library";
import type { MediaType } from "@/lib/media";
import { useTRPC } from "@/trpc/client";
import { RatingScale } from "./rating-scale";

const MAX_REVIEW_LENGTH = 10_000;

type FinishTarget = {
  mediaId?: string;
  type: MediaType;
  providerId?: string;
  title: string;
};

/** The two statuses a title can be rated and reviewed in. */
export type Verdictable = Extract<LibraryStatus, "finished" | "dropped">;

type Props = {
  title: FinishTarget;
  status: Verdictable;
  onClose: (finished: boolean, mediaId?: string) => void;
};

export function FinishDialog({ title, status, onClose }: Props) {
  const trpc = useTRPC();
  const reviewId = useId();
  const [rating, setRating] = useState<number | null>(null);
  const [body, setBody] = useState("");
  const [failed, setFailed] = useState(false);
  const ensure = useMutation(trpc.library.ensure.mutationOptions());
  const finish = useMutation(trpc.library.save.mutationOptions());
  const review = useMutation(trpc.reviews.save.mutationOptions());
  const busy = ensure.isPending || finish.isPending || review.isPending;
  const done = statusLabel(status, title.type).toLowerCase();
  const optional = status === "dropped";
  const words = body.trim();
  const unrated = rating === null && (!optional || words !== "");

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (unrated) return;
    if (!(await beforeFirstSave())) return;
    setFailed(false);
    let id: string | null = title.mediaId ?? null;
    try {
      if (!id && title.providerId) {
        id = (await ensure.mutateAsync({ type: title.type, providerId: title.providerId })).mediaId;
      }
      if (!id) {
        setFailed(true);
        return;
      }
      await finish.mutateAsync({ mediaId: id, status, rating: rating ?? undefined });
      if (words) await review.mutateAsync({ target: { mediaId: id }, body: words });
    } catch {
      setFailed(true);
      return;
    }
    toast(
      <>
        <cite>{title.title}</cite>: {done}
        {rating !== null && `, rated ${formatRating(rating)}`}
      </>,
    );
    onClose(true, id);
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose(false)}>
      <DialogContent>
        <form onSubmit={submit} className="contents">
          <div>
            <DialogTitle>{optional ? "Rate it anyway?" : `Rate to mark as ${done}`}</DialogTitle>
            <DialogDescription>
              <cite>{title.title}</cite>
              {optional && ": a rating and a review are both optional"}
            </DialogDescription>
          </div>
          <div className="finish">
            <div className={cn("dial__num", rating === null && "is-empty")}>
              {rating === null ? "–" : formatRating(rating)}
            </div>
            <RatingScale className="dial__scale--bare" value={rating} onChange={setRating} />
          </div>
          <div className="field">
            <label htmlFor={reviewId}>
              Review <span className="hint">(optional)</span>
            </label>
            <textarea
              className="textarea"
              id={reviewId}
              value={body}
              maxLength={MAX_REVIEW_LENGTH}
              onChange={(event) => setBody(event.target.value)}
            />
            {optional && unrated && <p className="hint">Rate it to post a review</p>}
          </div>
          {failed && (
            <p role="alert" className="error">
              Couldn't save. Try again.
            </p>
          )}
          <DialogFooter>
            <button type="button" className="btn btn--ghost" onClick={() => onClose(false)}>
              Cancel
            </button>
            <button type="submit" className="btn btn--primary" disabled={unrated || busy}>
              Save
            </button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
