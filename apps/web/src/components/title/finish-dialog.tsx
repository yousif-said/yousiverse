"use client";

import { useMutation } from "@tanstack/react-query";
import { Dialog, DialogContent, DialogFooter, DialogTitle } from "@yousiverse/ui/components/dialog";
import { cn } from "cn";
import { useId, useState } from "react";
import { beforeFirstSave } from "@/components/ui/first-save";
import { toast } from "@/components/ui/toast";
import { formatRating } from "@/lib/format";
import { statusLabel } from "@/lib/library";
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

type Props = {
  title: FinishTarget | null;
  onClose: (finished: boolean, mediaId?: string) => void;
};

export function FinishDialog({ title, onClose }: Props) {
  const trpc = useTRPC();
  const reviewId = useId();
  const [rating, setRating] = useState<number | null>(null);
  const [failed, setFailed] = useState(false);
  const ensure = useMutation(trpc.library.ensure.mutationOptions());
  const finish = useMutation(trpc.library.save.mutationOptions());
  const review = useMutation(trpc.reviews.save.mutationOptions());
  const busy = ensure.isPending || finish.isPending || review.isPending;
  const done = title ? statusLabel("finished", title.type).toLowerCase() : "";

  function close(finished: boolean, mediaId?: string) {
    setRating(null);
    setFailed(false);
    onClose(finished, mediaId);
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!title || rating === null) return;
    const body = String(new FormData(event.currentTarget).get("review")).trim();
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
      await finish.mutateAsync({ mediaId: id, status: "finished", rating });
      if (body) await review.mutateAsync({ target: { mediaId: id }, body });
    } catch {
      setFailed(true);
      return;
    }
    toast(
      <>
        <cite>{title.title}</cite>: {done}, rated {formatRating(rating)}
      </>,
    );
    close(true, id);
  }

  return (
    <Dialog open={title !== null} onOpenChange={(open) => !open && close(false)}>
      <DialogContent>
        <form onSubmit={submit} className="contents">
          <div>
            <DialogTitle>Rate to mark as {done}</DialogTitle>
            {title && (
              <p className="hint mt-1">
                <cite>{title.title}</cite>
              </p>
            )}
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
