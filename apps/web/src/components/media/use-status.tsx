"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { RouterOutputs } from "@yousiverse/api";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { FinishDialog, type Verdictable } from "@/components/title/finish-dialog";
import { confirmAction } from "@/components/ui/confirm";
import { beforeFirstSave } from "@/components/ui/first-save";
import { toast } from "@/components/ui/toast";
import { questionBefore } from "@/lib/leaving";
import { type LibraryStatus, statusLabel } from "@/lib/library";
import type { MediaType } from "@/lib/media";
import { useTRPC } from "@/trpc/client";

type Removed = NonNullable<RouterOutputs["library"]["remove"]>;

type Title = {
  mediaId?: string;
  type: MediaType;
  providerId?: string;
  title: string;
  status: LibraryStatus | null;
};

const codeOf = (error: unknown) => (error as { data?: { code?: string } }).data?.code;

export const PRESS_AGAIN = "Press again to remove it from your library";

/** Changes a title's status, from a card or from its own page, with the same questions either way. */
export function useStatus({ mediaId, type, providerId, title, status: stored }: Title) {
  const trpc = useTRPC();
  const router = useRouter();
  const queryClient = useQueryClient();
  const [status, setStatus] = useState(stored);
  const [foundId, setFoundId] = useState(mediaId);
  const [rating, setRating] = useState<Verdictable | null>(null);
  const [asking, setAsking] = useState(false);
  useEffect(() => setStatus(stored), [stored]);
  useEffect(() => setFoundId(mediaId), [mediaId]);

  const ensure = useMutation(trpc.library.ensure.mutationOptions());
  const save = useMutation(trpc.library.save.mutationOptions());
  const remove = useMutation(trpc.library.remove.mutationOptions());
  const restore = useMutation(trpc.library.restore.mutationOptions());
  const busy =
    asking || ensure.isPending || save.isPending || remove.isPending || restore.isPending;
  const name = <cite>{title}</cite>;

  function refresh() {
    void queryClient.invalidateQueries(trpc.library.pathFilter());
    void queryClient.invalidateQueries(trpc.recommendations.like.pathFilter());
    router.refresh();
  }

  async function findId(): Promise<string> {
    if (foundId) return foundId;
    if (!providerId) throw new Error("This title has no id to find it by.");
    const found = await ensure.mutateAsync({ type, providerId });
    setFoundId(found.mediaId);
    return found.mediaId;
  }

  /** What the person said of this title, and whether they still want to go on. */
  async function agreed(next: LibraryStatus | null): Promise<{ rated: boolean } | null> {
    if (!status || !foundId) return { rated: false };
    const verdict = await queryClient.fetchQuery({
      ...trpc.library.verdict.queryOptions({ mediaId: foundId }),
      staleTime: 0,
    });
    const question = questionBefore(status, next, type, verdict);
    if (question && !(await confirmAction(question))) return null;
    return verdict;
  }

  async function putBack(id: string, removed: Removed) {
    try {
      await restore.mutateAsync({ ...removed, mediaId: id });
    } catch {
      toast(<>Couldn't put {name} back. Try again.</>, { failed: true });
      return;
    }
    setStatus(removed.status);
    toast(<>{name}: back in your library</>);
    refresh();
  }

  const undo = (id: string, removed: Removed | null) =>
    removed && { action: { label: "Undo", run: () => void putBack(id, removed) } };

  async function choose(next: LibraryStatus) {
    if (busy) return;
    if (next === status) return takeOut();
    const before = status;
    setAsking(true);
    try {
      const verdict = await agreed(next);
      if (!verdict) return;
      if ((next === "finished" || next === "dropped") && !verdict.rated) {
        setRating(next);
        return;
      }
      if (!(await beforeFirstSave())) return;
      setStatus(next);
      const id = await findId();
      const { removed } = await save.mutateAsync({
        mediaId: id,
        status: next,
        deleteVerdict: true,
      });
      const lost = removed && (removed.rating !== null || removed.review) ? removed : null;
      toast(
        <>
          {name}: {statusLabel(next, type).toLowerCase()}
        </>,
        undo(id, lost),
      );
      refresh();
    } catch (error) {
      setStatus(before);
      if (codeOf(error) === "BAD_REQUEST") {
        toast(<>{name} isn't out yet, so you can only want it</>, { failed: true });
      } else toast(<>Couldn't update {name}. Try again.</>, { failed: true });
    } finally {
      setAsking(false);
    }
  }

  async function takeOut() {
    if (busy || !status) return;
    setAsking(true);
    try {
      if (!(await agreed(null))) return;
      const id = await findId();
      const removed = await remove.mutateAsync({ mediaId: id, deleteVerdict: true });
      setStatus(null);
      toast(<>{name}: removed from your library</>, undo(id, removed));
      refresh();
    } catch {
      toast(<>Couldn't remove {name}. Try again.</>, { failed: true });
    } finally {
      setAsking(false);
    }
  }

  const dialog = rating && (
    <FinishDialog
      title={{ mediaId: foundId, type, providerId, title }}
      status={rating}
      onClose={(saved, id) => {
        setRating(null);
        if (id) setFoundId(id);
        if (!saved) return;
        setStatus(rating);
        refresh();
      }}
    />
  );

  return { status, busy, choose, dialog };
}
