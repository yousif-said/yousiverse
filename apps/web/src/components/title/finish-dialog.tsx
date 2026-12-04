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
import { statusLabel } from "@/lib/library";
import type { MediaType } from "@/lib/media";
import { useTRPC } from "@/trpc/client";
import { RatingScale } from "./rating-scale";

// Matches the limit the API enforces.
const MAX_REVIEW_LENGTH = 10_000;

type Props = {
  /** The title being finished, or null while nothing is. */
  title: { mediaId: string; type: MediaType; title: string } | null;
  /**
   * Called when the dialog closes, whether or not the title was finished. Whoever opened it
   * shows the result: the dialog itself does not load the page again.
   */
  onClose: (finished: boolean) => void;
};

/**
 * Finishing a title: it asks for the rating that finishes it, and takes a review if the person
 * wants to leave one. Nothing is saved until its button is pressed.
 */
export function FinishDialog({ title, onClose }: Props) {
  const trpc = useTRPC();
  const reviewId = useId();
  const [rating, setRating] = useState<number | null>(null);
  const [failed, setFailed] = useState(false);
  const finish = useMutation(trpc.library.save.mutationOptions());
  const review = useMutation(trpc.reviews.save.mutationOptions());
  const busy = finish.isPending || review.isPending;
  const done = title ? statusLabel("finished", title.type).toLowerCase() : "";

  function close(finished: boolean) {
    setRating(null);
    setFailed(false);
    onClose(finished);
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!title || rating === null) return;
    const body = String(new FormData(event.currentTarget).get("review")).trim();
    if (!(await beforeFirstSave())) return;
    setFailed(false);
    try {
      await finish.mutateAsync({ mediaId: title.mediaId, status: "finished", rating });
      if (body) await review.mutateAsync({ target: { mediaId: title.mediaId }, body });
    } catch {
      setFailed(true);
      return;
    }
    toast(
      <>
        <cite>{title.title}</cite>: {done}, rated {formatRating(rating)}
      </>,
    );
    close(true);
  }

  return (
    <Dialog open={title !== null} onOpenChange={(open) => !open && close(false)}>
      <DialogContent>
        <form onSubmit={submit} className="contents">
          <div>
            <DialogTitle>Rate it to mark it as {done}</DialogTitle>
            <DialogDescription>
              Your rating is what finishes <cite>{title?.title}</cite>; a review is up to you.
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
              name="review"
              maxLength={MAX_REVIEW_LENGTH}
              style={{ minHeight: 84 }}
            />
          </div>
          {failed && (
            <p role="alert" className="error">
              That did not save. Check your connection and try again.
            </p>
          )}
          <DialogFooter>
            <button type="button" className="btn btn--ghost" onClick={() => close(false)}>
              Cancel
            </button>
            <button type="submit" className="btn btn--primary" disabled={rating === null || busy}>
              Save and mark as {done}
            </button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
