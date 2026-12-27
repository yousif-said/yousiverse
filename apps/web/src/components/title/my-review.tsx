"use client";

import { useMutation } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { MemberName } from "@/components/member-name";
import { Avatar } from "@/components/ui/avatar";
import { confirmAction } from "@/components/ui/confirm";
import { Icon } from "@/components/ui/icon";
import { Reactions } from "@/components/ui/reactions";
import { toast } from "@/components/ui/toast";
import { formatRating } from "@/lib/format";
import type { Target } from "@/lib/targets";
import { VISIBILITY, type Visibility, visibilityNote } from "@/lib/visibility";
import { useTRPC } from "@/trpc/client";
import { ReviewForm } from "./review-form";
import { ReviewReplies } from "./review-replies";

type Props = {
  target: Target;
  username: string | null;
  name: string | null;
  picture?: string | null;
  review: {
    id: string;
    body: string;
    visibility: Visibility;
    spoiler: boolean;
    rating: number | null;
    replies: number;
    likes: number;
    dislikes: number;
  };
  when: string;
  placeholder: string;
};

export function MyReview({ target, username, name, picture, review, when, placeholder }: Props) {
  const trpc = useTRPC();
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [failed, setFailed] = useState(false);
  const [deleting, startTransition] = useTransition();
  const remove = useMutation(trpc.reviews.remove.mutationOptions());
  const mark = VISIBILITY[review.visibility];

  const editButton = useRef<HTMLButtonElement>(null);
  const wasEditing = useRef(false);
  useEffect(() => {
    if (wasEditing.current && !editing) editButton.current?.focus();
    wasEditing.current = editing;
  }, [editing]);

  async function deleteReview() {
    const sure = await confirmAction({
      title: "Delete your review?",
      body: "This can't be undone.",
      confirm: "Delete",
    });
    if (!sure) return;
    setFailed(false);
    startTransition(async () => {
      try {
        await remove.mutateAsync({ target });
      } catch {
        setFailed(true);
        return;
      }
      toast("Review deleted");
      router.refresh();
    });
  }

  if (editing) {
    return (
      <div className="review--mine">
        <ReviewForm
          target={target}
          username={username}
          name={name}
          picture={picture}
          placeholder={placeholder}
          rated={review.rating !== null}
          review={review}
          onClose={() => setEditing(false)}
        />
      </div>
    );
  }

  return (
    <article className="review review--mine" id={`review-${review.id}`}>
      <h3 className="label review__mine">
        Your review{visibilityNote(review.visibility, "visible only to you")}
      </h3>
      <Avatar username={username} name={name} picture={picture} size={40} linked />
      <div>
        <div className="review__who">
          <MemberName username={username} />
          <span className="chip">
            <Icon name={mark.icon} size="sm" />
            {mark.label}
          </span>
          {review.spoiler && <span className="chip">Spoilers</span>}
        </div>
        <div className="review__when">{when}</div>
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
      <p className="review__body">{review.body}</p>
      <div className="review__acts">
        <button
          type="button"
          ref={editButton}
          className="btn btn--sm btn--soft"
          aria-label="Edit review"
          onClick={() => setEditing(true)}
        >
          <Icon name="pencil" size="sm" />
          Edit
        </button>
        <button
          type="button"
          className="btn btn--sm btn--soft btn--danger"
          aria-label="Delete review"
          disabled={deleting}
          onClick={deleteReview}
        >
          Delete
        </button>
      </div>
      {failed && (
        <p role="alert" className="error">
          Couldn't delete your review. Try again.
        </p>
      )}
      <div className="review__body review__foot">
        <Reactions
          kind="review"
          id={review.id}
          likes={review.likes}
          dislikes={review.dislikes}
          liked={null}
          mine
        />
        <ReviewReplies reviewId={review.id} count={review.replies} author={null} />
      </div>
    </article>
  );
}
