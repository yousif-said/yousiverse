"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@yousiverse/ui/components/dropdown-menu";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { FinishDialog } from "@/components/title/finish-dialog";
import { beforeFirstSave } from "@/components/ui/first-save";
import { Icon } from "@/components/ui/icon";
import { toast } from "@/components/ui/toast";
import { isUnreleased } from "@/lib/days";
import {
  isLibraryStatus,
  type LibraryStatus,
  STATUS_ICONS,
  statusesFor,
  statusLabel,
} from "@/lib/library";
import type { MediaType } from "@/lib/media";
import { removing } from "@/lib/removing";
import { useTRPC } from "@/trpc/client";

type Props = {
  mediaId?: string;
  type: MediaType;
  providerId?: string;
  title: string;
  status?: LibraryStatus | null;
  rating?: number | null;
  releaseDate: string | null;
  variant?: "card" | "button";
};

export function StatusMenu({
  mediaId,
  type,
  providerId,
  title,
  status: initial = null,
  rating,
  releaseDate,
  variant = "card",
}: Props) {
  const trpc = useTRPC();
  const router = useRouter();
  const queryClient = useQueryClient();
  const [status, setStatus] = useState<LibraryStatus | null>(initial);
  const [resolvedId, setResolvedId] = useState<string | undefined>(mediaId);
  const [finishing, setFinishing] = useState(false);

  useEffect(() => {
    setStatus(initial);
  }, [initial]);

  useEffect(() => {
    setResolvedId(mediaId);
  }, [mediaId]);

  const ensure = useMutation(trpc.library.ensure.mutationOptions());
  const save = useMutation(trpc.library.save.mutationOptions());
  const remove = useMutation(trpc.library.remove.mutationOptions());
  const restore = useMutation(trpc.library.restore.mutationOptions());
  const busy = ensure.isPending || save.isPending || remove.isPending || restore.isPending;
  const name = <cite>{title}</cite>;

  function refresh() {
    void queryClient.invalidateQueries(trpc.library.pathFilter());
    void queryClient.invalidateQueries(trpc.recommendations.like.pathFilter());
    router.refresh();
  }

  async function resolveId(): Promise<string> {
    if (resolvedId) return resolvedId;
    if (!providerId) throw new Error("Missing media identifier");
    const { mediaId: found } = await ensure.mutateAsync({ type, providerId });
    setResolvedId(found);
    return found;
  }

  async function choose(next: LibraryStatus) {
    if (busy || next === status) return;
    if (next === "finished" && (rating === null || (!status && rating === undefined))) {
      setFinishing(true);
      return;
    }
    if (!(await beforeFirstSave())) return;
    const prev = status;
    setStatus(next);
    try {
      const id = await resolveId();
      await save.mutateAsync({ mediaId: id, status: next });
    } catch (error) {
      setStatus(prev);
      if ((error as { data?: { code?: string } })?.data?.code === "PRECONDITION_FAILED") {
        setFinishing(true);
        return;
      }
      toast(<>{name} couldn't be updated. Try again.</>, {
        failed: true,
      });
      return;
    }
    toast(
      <>
        {name}: {statusLabel(next, type).toLowerCase()}
      </>,
    );
    refresh();
  }

  async function takeOut() {
    if (busy || !status) return;
    let id: string;
    let removed: Awaited<ReturnType<typeof remove.mutateAsync>> | undefined;
    try {
      id = await resolveId();
      removed = await removing((deleteReview) => remove.mutateAsync({ mediaId: id, deleteReview }));
    } catch {
      toast(<>{name} couldn't be removed. Try again.</>, {
        failed: true,
      });
      return;
    }
    if (removed === undefined) return;
    const gone = removed;
    setStatus(null);
    toast(
      <>{name}: removed from your library</>,
      gone && {
        action: {
          label: "Undo",
          run: async () => {
            await restore.mutateAsync({ mediaId: id, ...gone });
            setStatus(gone.status);
            refresh();
          },
        },
      },
    );
    refresh();
  }

  return (
    <>
      <DropdownMenu>
        {variant === "button" ? (
          <DropdownMenuTrigger
            className="btn btn--sm btn--soft"
            data-held={status ? "" : undefined}
            disabled={busy}
            aria-label={
              status
                ? `${statusLabel(status, type)} · Change status for ${title}`
                : `Add ${title} to library`
            }
          >
            <Icon name={status ? STATUS_ICONS[status] : "plus"} size="sm" />
            {status ? statusLabel(status, type) : "Add"}
            <Icon name="chev-d" size="sm" />
          </DropdownMenuTrigger>
        ) : (
          <DropdownMenuTrigger
            className="card__menu card__menu--status"
            data-held={status ? "" : undefined}
            disabled={busy}
            title={status ? `${statusLabel(status, type)} · Change status` : "Add to library"}
            aria-label={
              status
                ? `${statusLabel(status, type)} · Change status for ${title}`
                : `Add ${title} to library`
            }
          >
            <Icon name={status ? STATUS_ICONS[status] : "plus"} size="sm" />
          </DropdownMenuTrigger>
        )}
        <DropdownMenuContent align="end">
          <DropdownMenuLabel>{status ? "Move to" : "Add to library"}</DropdownMenuLabel>
          <DropdownMenuRadioGroup
            value={status ?? ""}
            onValueChange={(value) => {
              if (isLibraryStatus(value)) void choose(value);
            }}
          >
            {statusesFor(isUnreleased(releaseDate), status).map((option) => (
              <DropdownMenuRadioItem key={option} value={option}>
                <Icon name={STATUS_ICONS[option]} />
                {statusLabel(option, type)}
                {option === status && <Icon name="check" />}
              </DropdownMenuRadioItem>
            ))}
          </DropdownMenuRadioGroup>
          {status && (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuItem onSelect={() => void takeOut()}>
                <Icon name="trash" />
                Remove from library
              </DropdownMenuItem>
            </>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
      {finishing && (
        <FinishDialog
          title={{ mediaId: resolvedId, type, providerId, title }}
          onClose={(finished, id) => {
            setFinishing(false);
            if (id) setResolvedId(id);
            if (finished) {
              setStatus("finished");
              refresh();
            }
          }}
        />
      )}
    </>
  );
}
