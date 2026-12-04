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

/** Marks one episode watched or not. The mark changes at once and goes back if saving fails. */
function useWatched({ episodeId, episodeNumber, watched: initiallyWatched }: Props) {
  const trpc = useTRPC();
  const router = useRouter();
  const setWatched = useMutation(trpc.library.setWatched.mutationOptions());
  const rate = useMutation(trpc.ratings.save.mutationOptions());
  const [watched, setShown] = useState(initiallyWatched);
  // Rating the episode elsewhere on the page marks it watched on the server; follow that.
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
      // Rating it is what marked it watched, so the rating went too; saving it again undoes both.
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

/** The round check mark at the end of an episode's row. */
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

/** The same mark as a full button, for the top of an episode's own page. */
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
