"use client";

import { useMutation } from "@tanstack/react-query";
import type { RouterOutputs } from "@yousiverse/api";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@yousiverse/ui/components/dropdown-menu";
import { useRouter } from "next/navigation";
import { startTransition, useOptimistic, useRef, useState } from "react";
import { beforeFirstSave, useUsualVisibility } from "@/components/ui/first-save";
import { Icon } from "@/components/ui/icon";
import { toast } from "@/components/ui/toast";
import {
  type LibraryEntry,
  type LibraryStatus,
  STATUS_ICONS,
  statusesFor,
  statusLabel,
} from "@/lib/library";
import type { MediaType } from "@/lib/media";
import { removing } from "@/lib/removing";
import { isVisibility, VISIBILITIES, VISIBILITY } from "@/lib/visibility";
import { useTRPC } from "@/trpc/client";
import { FinishDialog } from "./finish-dialog";

type Entry = Pick<LibraryEntry, "status" | "visibility">;
type Removed = NonNullable<RouterOutputs["library"]["remove"]>;

type Props = {
  mediaId: string;
  type: MediaType;
  title: string;
  entry: Entry | null;
  rated: boolean;
  unreleased: boolean;
  children?: React.ReactNode;
};

export function StatusControl({ mediaId, type, title, entry, rated, unreleased, children }: Props) {
  const trpc = useTRPC();
  const router = useRouter();
  const [shown, setShown] = useOptimistic(entry);
  const [failed, setFailed] = useState(false);
  const [finishing, setFinishing] = useState(false);
  const usual = useUsualVisibility();
  const save = useMutation(trpc.library.save.mutationOptions());
  const remove = useMutation(trpc.library.remove.mutationOptions());
  const restore = useMutation(trpc.library.restore.mutationOptions());
  const statuses = useRef<HTMLDivElement>(null);

  async function change(next: Entry, done: React.ReactNode) {
    if (!(await beforeFirstSave())) return;
    setFailed(false);
    startTransition(async () => {
      setShown(next);
      try {
        await save.mutateAsync({
          mediaId,
          status: next.status,
          visibility: shown ? next.visibility : undefined,
        });
      } catch {
        setFailed(true);
        return;
      }
      toast(done);
      router.refresh();
    });
  }

  function takeOut() {
    setFailed(false);
    statuses.current?.querySelector("button")?.focus();
    startTransition(async () => {
      setShown(null);
      try {
        const removed = await removing((deleteReview) =>
          remove.mutateAsync({ mediaId, deleteReview }),
        );
        if (removed === undefined) return;
        toast(
          <>
            <cite>{title}</cite>: removed from your library
          </>,
          removed && { action: { label: "Undo", run: () => putBack(removed) } },
        );
      } catch {
        setFailed(true);
        return;
      }
      router.refresh();
    });
  }

  async function putBack(removed: Removed) {
    try {
      await restore.mutateAsync({ mediaId, ...removed });
    } catch {
      setFailed(true);
      return;
    }
    toast("Back in your library");
    router.refresh();
  }

  function setStatus(status: LibraryStatus) {
    if (status === shown?.status) {
      takeOut();
      return;
    }
    if (status === "finished" && !rated) {
      setFinishing(true);
      return;
    }
    void change(
      { status, visibility: shown?.visibility ?? usual },
      <>
        <cite>{title}</cite>: {statusLabel(status, type).toLowerCase()}
      </>,
    );
  }

  function showTo(current: Entry, visibility: Entry["visibility"]) {
    if (visibility === current.visibility) return;
    void change(
      { ...current, visibility },
      `Visible to: ${VISIBILITY[visibility].label.toLowerCase()}`,
    );
  }

  return (
    <>
      {/* biome-ignore lint/a11y/useSemanticElements: a fieldset cannot be laid out as this strip. */}
      <div
        ref={statuses}
        className="status"
        role="group"
        aria-label={shown ? "In your library" : "Add to your library"}
      >
        {statusesFor(unreleased, shown?.status).map((status) => (
          <button
            key={status}
            type="button"
            aria-pressed={shown?.status === status}
            title={
              shown?.status === status ? "Press again to remove it from your library" : undefined
            }
            onClick={() => setStatus(status)}
          >
            <Icon name={STATUS_ICONS[status]} />
            {statusLabel(status, type)}
          </button>
        ))}
      </div>
      <div className="hero__more">
        {children}
        {shown && (
          <DropdownMenu>
            <DropdownMenuTrigger
              className="btn btn--ghost btn--sm hero__vis"
              aria-label={`Who can see this in your library: ${VISIBILITY[shown.visibility].label}`}
            >
              <Icon name={VISIBILITY[shown.visibility].icon} size="sm" />
              {VISIBILITY[shown.visibility].label}
              <Icon name="chev-d" size="sm" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start">
              <DropdownMenuLabel>Who can see this in your library</DropdownMenuLabel>
              <DropdownMenuRadioGroup
                value={shown.visibility}
                onValueChange={(value) => {
                  if (isVisibility(value)) showTo(shown, value);
                }}
              >
                {VISIBILITIES.map((option) => (
                  <DropdownMenuRadioItem key={option} value={option}>
                    <Icon name={VISIBILITY[option].icon} />
                    {VISIBILITY[option].label}
                    {option === shown.visibility && <Icon name="check" />}
                  </DropdownMenuRadioItem>
                ))}
              </DropdownMenuRadioGroup>
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </div>
      {failed && (
        <p role="alert" className="error">
          Couldn't update your library. Try again.
        </p>
      )}
      <FinishDialog
        title={finishing ? { mediaId, type, title } : null}
        onClose={(finished) => {
          setFinishing(false);
          if (!finished) return;
          startTransition(() => {
            setShown({ status: "finished", visibility: shown?.visibility ?? usual });
            router.refresh();
          });
        }}
      />
    </>
  );
}
