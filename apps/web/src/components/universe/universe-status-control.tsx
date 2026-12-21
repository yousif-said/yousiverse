"use client";

import { useMutation } from "@tanstack/react-query";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@yousiverse/ui/components/dropdown-menu";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { beforeFirstSave } from "@/components/ui/first-save";
import { Icon } from "@/components/ui/icon";
import { toast } from "@/components/ui/toast";
import { LIBRARY_STATUSES, type LibraryStatus, STATUS_ICONS, statusLabel } from "@/lib/library";
import type { MediaType } from "@/lib/media";
import { useTRPC } from "@/trpc/client";

type Props = {
  mediaId: string;
  type: MediaType;
  title: string;
  status?: LibraryStatus;
};

export function UniverseStatusControl({ mediaId, type, title, status: initial }: Props) {
  const trpc = useTRPC();
  const router = useRouter();
  const [status, setStatus] = useState<LibraryStatus | undefined>(initial);
  const set = useMutation(trpc.library.save.mutationOptions());
  const remove = useMutation(trpc.library.remove.mutationOptions());
  const busy = set.isPending || remove.isPending;

  async function choose(next: LibraryStatus) {
    if (busy || next === status) return;
    if (!(await beforeFirstSave())) return;
    const prev = status;
    setStatus(next);
    try {
      await set.mutateAsync({ mediaId, status: next });
      toast(
        <>
          <cite>{title}</cite>: {statusLabel(next, type)}
        </>,
      );
      router.refresh();
    } catch {
      setStatus(prev);
      toast("Could not update status", { failed: true });
    }
  }

  async function removeFromLibrary() {
    if (busy || !status) return;
    const prev = status;
    setStatus(undefined);
    try {
      await remove.mutateAsync({ mediaId });
      toast(
        <>
          <cite>{title}</cite>: removed from library
        </>,
        {
          action: {
            label: "Undo",
            run: async () => {
              await set.mutateAsync({ mediaId, status: prev });
              setStatus(prev);
              router.refresh();
            },
          },
        },
      );
      router.refresh();
    } catch {
      setStatus(prev);
      toast("Could not remove title", { failed: true });
    }
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        className={status ? "btn btn--soft btn--sm" : "btn btn--primary btn--sm"}
        disabled={busy}
        aria-label={`Library status for ${title}`}
      >
        <Icon name={status ? STATUS_ICONS[status] : "plus"} size="sm" />
        {status ? statusLabel(status, type) : "Add"}
        <Icon name="chev-d" size="sm" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {LIBRARY_STATUSES.map((option) => (
          <DropdownMenuItem key={option} onSelect={() => choose(option)}>
            <Icon name={STATUS_ICONS[option]} size="sm" />
            {statusLabel(option, type)}
            {status === option && <Icon name="check" size="sm" className="ml-auto" />}
          </DropdownMenuItem>
        ))}
        {status && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem className="text-[var(--warn)]" onSelect={removeFromLibrary}>
              <Icon name="trash" size="sm" />
              Remove from library
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
