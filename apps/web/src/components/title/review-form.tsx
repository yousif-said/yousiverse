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

// Matches the limit the API enforces.
const MAX_REVIEW_LENGTH = 10_000;

type Props = {
  target: Target;
  /** The signed-in person's username, for their avatar. Null until they choose one. */
  username: string | null;
  /** Their name, for the initials on it. */
  name: string | null;
  /** Their picture, for `Avatar`. */
  picture?: string | null;
  placeholder: string;
  /** A line under the box of a new review. */
  hint?: string;
  /** Whether they have rated it. A review needs a rating, given on the dial above the box. */
  rated: boolean;
  /** The review being rewritten. Without one, the form posts a new review. */
  review?: { body: string; visibility: Visibility; spoiler: boolean };
  /** Leaves the form without saving, and is called once a rewritten review is saved. */
  onClose?: () => void;
};

/**
 * The box a review is written in, with who can read it chosen beside the button. A new review
 * starts on the person's usual choice.
 */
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
  // Stays pending until the page shows the saved review, so the form cannot be sent twice.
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
    <form className="composer" onSubmit={submit}>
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
              <button
                type="submit"
                className="btn btn--primary btn--sm"
                disabled={pending || needsRating}
              >
                Save changes
              </button>
            </div>
          ) : (
            <div className="composer__send">
              <button
                type="submit"
                className="btn btn--primary btn--sm"
                disabled={pending || needsRating}
              >
                Post review
              </button>
            </div>
          )}
        </div>
        {needsRating ? (
          <p className="hint composer__hint">
            Rate it above first. A review goes with your rating.
          </p>
        ) : (
          hint && !review && <p className="hint composer__hint">{hint}</p>
        )}
        {failed && (
          <p role="alert" className="error">
            Your review could not be saved. Check your connection and try again.
          </p>
        )}
      </div>
    </form>
  );
}
