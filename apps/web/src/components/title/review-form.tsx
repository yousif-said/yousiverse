"use client";

import { useMutation } from "@tanstack/react-query";
import { Switch } from "@yousiverse/ui/components/switch";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState, useTransition } from "react";
import { Avatar } from "@/components/ui/avatar";
import { beforeFirstSave, useUsualVisibility } from "@/components/ui/first-save";
import { toast } from "@/components/ui/toast";
import type { Target } from "@/lib/targets";
import { isVisibility, VISIBILITIES, VISIBILITY, type Visibility } from "@/lib/visibility";
import { useTRPC } from "@/trpc/client";
import { useRatingDraft } from "./rating-draft";

const MAX_REVIEW_LENGTH = 10_000;

type Props = {
  target: Target;
  username: string | null;
  name: string | null;
  picture?: string | null;
  placeholder: string;
  hint?: string;
  rated: boolean;
  review?: { body: string; visibility: Visibility; spoiler: boolean };
  onClose?: () => void;
};

export function ReviewForm({
  target,
  username,
  name,
  picture,
  placeholder,
  hint,
  rated,
  review,
  onClose,
}: Props) {
  const trpc = useTRPC();
  const router = useRouter();
  const bodyId = useId();
  const visibilityId = useId();
  const spoilerId = useId();
  const [spoiler, setSpoiler] = useState(review?.spoiler ?? false);
  const [failed, setFailed] = useState(false);
  const [pending, startTransition] = useTransition();
  const save = useMutation(trpc.reviews.save.mutationOptions());
  const bodyField = useRef<HTMLTextAreaElement>(null);
  const rewriting = review !== undefined;
  const usual = useUsualVisibility();
  const { draft, setDraft } = useRatingDraft();
  const needsRating = !rated && draft === null;
  useEffect(() => {
    if (rewriting) bodyField.current?.focus();
  }, [rewriting]);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const body = String(form.get("body")).trim();
    const visibility = form.get("visibility");
    if (!body || needsRating || !(await beforeFirstSave())) return;
    setFailed(false);
    startTransition(async () => {
      try {
        await save.mutateAsync({
          target,
          body,
          visibility: isVisibility(visibility) ? visibility : undefined,
          spoiler,
          rating: draft ?? undefined,
        });
      } catch {
        setFailed(true);
        return;
      }
      setDraft(null);
      toast(rewriting ? "Review saved" : "Review posted");
      startTransition(() => {
        router.refresh();
        onClose?.();
      });
    });
  }

  return (
    <>
      {needsRating && (
        <div className="composer composer--locked">
          <Avatar username={username} name={name} picture={picture} size={40} />
          <p>Rate it above to write a review</p>
        </div>
      )}
      <form className="composer" onSubmit={submit} hidden={needsRating}>
        <Avatar username={username} name={name} picture={picture} size={40} />
        <div className="min-w-0 flex-1">
          <label className="sr-only" htmlFor={bodyId}>
            Your review
          </label>
          <textarea
            id={bodyId}
            ref={bodyField}
            name="body"
            required
            maxLength={MAX_REVIEW_LENGTH}
            defaultValue={review?.body}
            placeholder={placeholder}
          />
          <div className="composer__bar">
            <div className="composer__who">
              <label className="hint" htmlFor={visibilityId}>
                Who can read this review
              </label>
              <select
                className="select"
                id={visibilityId}
                name="visibility"
                defaultValue={review?.visibility ?? usual}
              >
                {VISIBILITIES.map((visibility) => (
                  <option key={visibility} value={visibility}>
                    {VISIBILITY[visibility].label}
                  </option>
                ))}
              </select>
            </div>
            <div className="composer__who">
              <Switch id={spoilerId} checked={spoiler} onCheckedChange={setSpoiler} />
              <label className="hint" htmlFor={spoilerId}>
                Contains spoilers
              </label>
            </div>
            {review ? (
              <div className="composer__send">
                <button type="button" className="btn btn--ghost btn--sm" onClick={onClose}>
                  Cancel
                </button>
                <button type="submit" className="btn btn--primary btn--sm" disabled={pending}>
                  Save changes
                </button>
              </div>
            ) : (
              <div className="composer__send">
                <button type="submit" className="btn btn--primary btn--sm" disabled={pending}>
                  Post review
                </button>
              </div>
            )}
          </div>
          {hint && !review && <p className="hint composer__hint">{hint}</p>}
          {failed && (
            <p role="alert" className="error">
              Your review could not be saved. Check your connection and try again.
            </p>
          )}
        </div>
      </form>
    </>
  );
}
