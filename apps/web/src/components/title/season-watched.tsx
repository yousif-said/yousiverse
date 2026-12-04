"use client";

import { useMutation } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { confirmAction } from "@/components/ui/confirm";
import { beforeFirstSave } from "@/components/ui/first-save";
import { Icon } from "@/components/ui/icon";
import { toast } from "@/components/ui/toast";
import { pluralize } from "@/lib/format";
import { useTRPC } from "@/trpc/client";

type Props = {
  seasonId: string;
  /** "Season 2", or "Specials". */
  name: string;
  /** True when every episode that has aired is already marked. */
  allWatched: boolean;
  /** How many of the season's episodes the person has rated: unmarking takes those ratings. */
  ratedCount: number;
};

/** Marks every aired episode of a season watched in one go, or clears the season. */
export function SeasonWatched({ seasonId, name, allWatched, ratedCount }: Props) {
  const trpc = useTRPC();
  const router = useRouter();
  const setSeason = useMutation(trpc.library.setSeasonWatched.mutationOptions());

  async function mark(watched: boolean) {
    if (watched && !(await beforeFirstSave())) return;
    if (
      !watched &&
      ratedCount > 0 &&
      !(await confirmAction({
        title: `Unmark ${name.toLowerCase()}?`,
        body: `Your ${pluralize(ratedCount, "episode rating")} in it will be removed too, with any review of those episodes.`,
        confirm: "Unmark and remove them",
      }))
    )
      return;
    try {
      const { changed } = await setSeason.mutateAsync({ seasonId, watched });
      toast(
        watched
          ? `${name}: ${pluralize(changed, "episode")} marked watched`
          : `${name}: ${pluralize(changed, "episode")} unmarked`,
        // One click changed many marks, so one click puts them back.
        watched && changed > 0 ? { action: { label: "Undo", run: () => mark(false) } } : undefined,
      );
    } catch {
      toast("That did not go through. Check your connection and try again.", { failed: true });
      return;
    }
    router.refresh();
  }

  return (
    <button
      type="button"
      className="btn btn--sm btn--soft"
      disabled={setSeason.isPending}
      onClick={() => mark(!allWatched)}
    >
      <Icon name="check" size="sm" />
      {allWatched ? `Unmark ${name.toLowerCase()}` : `Mark ${name.toLowerCase()} watched`}
    </button>
  );
}
