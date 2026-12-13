"use client";

import { useMutation } from "@tanstack/react-query";
import { cn } from "cn";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { beforeFirstSave } from "@/components/ui/first-save";
import { Icon } from "@/components/ui/icon";
import { toast } from "@/components/ui/toast";
import { removing } from "@/lib/removing";
import { useTRPC } from "@/trpc/client";

type Props = { episodeId: string; episodeNumber: number; watched: boolean };

function useWatched({ episodeId, episodeNumber, watched: initiallyWatched }: Props) {
  const trpc = useTRPC();
  const router = useRouter();
  const setWatched = useMutation(trpc.library.setWatched.mutationOptions());
  const rate = useMutation(trpc.ratings.save.mutationOptions());
  const [watched, setShown] = useState(initiallyWatched);

  const [lastKnown, setLastKnown] = useState(initiallyWatched);
  if (initiallyWatched !== lastKnown) {
    setLastKnown(initiallyWatched);
    setShown(initiallyWatched);
  }

  async function toggle() {
    if (setWatched.isPending) return;
    const next = !watched;
    if (next && !(await beforeFirstSave())) return;
    setShown(next);
    let removedRating: number | null;
    try {
      const changed = await removing((deleteReview) =>
        setWatched.mutateAsync({ episodeId, watched: next, deleteReview }),
      );
      if (changed === undefined) {
        setShown(!next);
        return;
      }
      removedRating = changed.rating;
    } catch {
      setShown(!next);
      toast("That did not go through. Check your connection and try again.", { failed: true });
      return;
    }
    if (next) toast(`Episode ${episodeNumber} marked watched`);
    else if (removedRating === null) toast(`Episode ${episodeNumber} unmarked`);
    else {
      const rating = removedRating;

      toast(`Episode ${episodeNumber} unmarked, and its rating removed`, {
        action: { label: "Undo", run: () => restore(rating) },
      });
    }
    router.refresh();
  }

  async function restore(rating: number) {
    try {
      await rate.mutateAsync({ target: { episodeId }, value: rating });
    } catch {
      toast("That did not go through. Check your connection and try again.", { failed: true });
      return;
    }
    setShown(true);
    router.refresh();
  }

  return { watched, toggle };
}

export function WatchedTick(props: Props) {
  const { watched, toggle } = useWatched(props);
  return (
    <button
      type="button"
      className="tick"
      aria-pressed={watched}
      aria-label={`${watched ? "Watched" : "Mark watched"}: episode ${props.episodeNumber}`}
      onClick={toggle}
    >
      <Icon name="check" />
    </button>
  );
}

export function WatchedButton(props: Props) {
  const { watched, toggle } = useWatched(props);
  return (
    <button
      type="button"
      className={cn("btn", watched ? "btn--primary" : "btn--soft")}
      aria-pressed={watched}
      onClick={toggle}
    >
      <Icon name="check" />
      {watched ? "Watched" : "Mark watched"}
    </button>
  );
}
