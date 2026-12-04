"use client";

import { useMutation } from "@tanstack/react-query";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogTitle,
  DialogTrigger,
} from "@yousiverse/ui/components/dialog";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Icon } from "@/components/ui/icon";
import { toast } from "@/components/ui/toast";
import { pluralize } from "@/lib/format";
import { MEDIA, type MediaType } from "@/lib/media";
import { useTRPC } from "@/trpc/client";
import { CheckRow } from "./check-row";
import { useTicks } from "./use-ticks";

type OwnClub = {
  id: string;
  name: string;
  memberCount: number;
  /** Whether the club has picked this title. */
  picked: boolean;
};

type Props = {
  mediaId: string;
  type: MediaType;
  /** The viewer's clubs that cover this kind of title. */
  clubs: OwnClub[];
  /** Whether the viewer is in any club at all, covering this kind of title or not. */
  inAClub: boolean;
};

/** What the toast says once Save has stored the ticks. */
function saved(added: OwnClub[], removed: OwnClub[]): string {
  const [only, ...rest] = [...added, ...removed];
  if (!only || rest.length > 0) return "Clubs updated";
  return added.length > 0 ? `Picked for ${only.name}` : `Removed from the picks of ${only.name}`;
}

/**
 * Picks a title for the signed-in person's clubs, or takes a pick back. The ticks are only a
 * choice until Save is pressed; closing any other way forgets them.
 */
export function PickForClub({ mediaId, type, clubs, inAClub }: Props) {
  const trpc = useTRPC();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [problem, setProblem] = useState<string>();
  const addPick = useMutation(trpc.clubs.addPick.mutationOptions());
  const removePick = useMutation(trpc.clubs.removePick.mutationOptions());
  const ticks = useTicks(clubs.filter((club) => club.picked).map((club) => club.id));
  const among = (ids: string[]) => clubs.filter((club) => ids.includes(club.id));

  async function save() {
    const added = among(ticks.added);
    const removed = among(ticks.removed);
    if (added.length + removed.length === 0) {
      setOpen(false);
      return;
    }
    setProblem(undefined);
    try {
      await Promise.all([
        ...added.map((club) => addPick.mutateAsync({ id: club.id, mediaId })),
        ...removed.map((club) => removePick.mutateAsync({ id: club.id, mediaId })),
      ]);
      toast(saved(added, removed));
      setOpen(false);
    } catch (error) {
      const { data, message } = error as { data?: { code?: string }; message?: string };
      // The API says who may take a pick back; anything else is not worth showing as it came.
      setProblem(
        data?.code === "FORBIDDEN" && message
          ? message
          : "The clubs could not be updated. Check your connection and try again.",
      );
    }
    router.refresh();
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (next) ticks.reset();
        setOpen(next);
        setProblem(undefined);
      }}
    >
      <DialogTrigger asChild>
        <button type="button" className="btn btn--sm btn--soft">
          <Icon name="clubs" size="sm" />
          Pick for a club
        </button>
      </DialogTrigger>
      <DialogContent>
        {clubs.length === 0 ? (
          <>
            <DialogTitle>Pick for a club</DialogTitle>
            {inAClub ? (
              <p className="dim">None of your clubs cover {MEDIA[type].plural}.</p>
            ) : (
              <p className="dim">
                You are not in a club yet.{" "}
                <Link className="link" href="/clubs">
                  Find one to join, or start your own
                </Link>
                .
              </p>
            )}
            <DialogFooter>
              <DialogClose asChild>
                <button type="button" className="btn btn--primary">
                  Done
                </button>
              </DialogClose>
            </DialogFooter>
          </>
        ) : (
          <>
            <div>
              <DialogTitle>Pick for a club</DialogTitle>
              <DialogDescription>
                Only clubs that cover {MEDIA[type].plural} are offered.
              </DialogDescription>
            </div>
            <ul className="rows">
              {clubs.map((club) => (
                <CheckRow
                  key={club.id}
                  checked={ticks.isTicked(club.id)}
                  onChange={(on) => ticks.tick(club.id, on)}
                  name={club.name}
                  sub={pluralize(club.memberCount, "member")}
                />
              ))}
            </ul>
            {problem && (
              <p role="alert" className="error">
                {problem}
              </p>
            )}
            <DialogFooter>
              <DialogClose asChild>
                <button type="button" className="btn btn--ghost">
                  Cancel
                </button>
              </DialogClose>
              <button
                type="button"
                className="btn btn--primary"
                disabled={addPick.isPending || removePick.isPending}
                onClick={save}
              >
                Save
              </button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
