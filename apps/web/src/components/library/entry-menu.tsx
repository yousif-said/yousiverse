"use client";

import { useMutation } from "@tanstack/react-query";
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
import { useState } from "react";
import { FinishDialog } from "@/components/title/finish-dialog";
import { Icon } from "@/components/ui/icon";
import { toast } from "@/components/ui/toast";
import {
  isLibraryStatus,
  LIBRARY_STATUSES,
  type LibraryStatus,
  STATUS_ICONS,
  statusLabel,
} from "@/lib/library";
import type { LibraryListEntry } from "@/lib/library-view";
import { removing } from "@/lib/removing";
import { useTRPC } from "@/trpc/client";

type Props = { entry: Pick<LibraryListEntry, "mediaId" | "title" | "type" | "status" | "rating"> };

/**
 * A library title's menu on its shelf: move it to another status, or take it out, without
 * opening its page. The shelves are loaded again once the change is stored.
 */
export function EntryMenu({ entry }: Props) {
  const trpc = useTRPC();
  const router = useRouter();
  const save = useMutation(trpc.library.save.mutationOptions());
  const remove = useMutation(trpc.library.remove.mutationOptions());
  const restore = useMutation(trpc.library.restore.mutationOptions());
  const [finishing, setFinishing] = useState(false);
  const { mediaId, title, type } = entry;
  const name = <cite>{title}</cite>;

  async function moveTo(status: LibraryStatus) {
    if (status === entry.status) return;
    // Finishing takes a rating, so an unrated title is asked for one instead of being moved.
    if (status === "finished" && entry.rating === null) {
      setFinishing(true);
      return;
    }
    try {
      await save.mutateAsync({ mediaId, status });
    } catch {
      toast(<>{name} could not be moved. Check your connection and try again.</>, {
        failed: true,
      });
      return;
    }
    toast(
      <>
        {name}: {statusLabel(status, type).toLowerCase()}
      </>,
    );
    router.refresh();
  }

  async function takeOut() {
    let removed: Awaited<ReturnType<typeof remove.mutateAsync>> | undefined;
    try {
      removed = await removing((deleteReview) => remove.mutateAsync({ mediaId, deleteReview }));
    } catch {
      toast(<>{name} could not be removed. Check your connection and try again.</>, {
        failed: true,
      });
      return;
    }
    // Undefined when the person kept their review, and with it the title.
    if (removed === undefined) return;
    const gone = removed;
    toast(
      <>{name}: removed from your library</>,
      gone && {
        action: {
          label: "Undo",
          run: async () => {
            await restore.mutateAsync({ mediaId, ...gone });
            router.refresh();
          },
        },
      },
    );
    router.refresh();
  }

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger className="card__menu" aria-label={`Move ${title}`}>
          <Icon name="more" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuLabel>Move to</DropdownMenuLabel>
          <DropdownMenuRadioGroup
            value={entry.status}
            onValueChange={(status) => {
              if (isLibraryStatus(status)) void moveTo(status);
            }}
          >
            {LIBRARY_STATUSES.map((status) => (
              <DropdownMenuRadioItem key={status} value={status}>
                <Icon name={STATUS_ICONS[status]} />
                {statusLabel(status, type)}
                {status === entry.status && <Icon name="check" />}
              </DropdownMenuRadioItem>
            ))}
          </DropdownMenuRadioGroup>
          <DropdownMenuSeparator />
          <DropdownMenuItem onSelect={() => void takeOut()}>
            <Icon name="trash" />
            Remove from library
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      {finishing && (
        <FinishDialog
          title={entry}
          onClose={(finished) => {
            setFinishing(false);
            if (finished) router.refresh();
          }}
        />
      )}
    </>
  );
}
