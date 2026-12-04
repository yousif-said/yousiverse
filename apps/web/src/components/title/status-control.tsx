"use client";

import { useMutation } from "@tanstack/react-query";
import type { RouterOutputs } from "@yousiverse/api";
import { useRouter } from "next/navigation";
import { startTransition, useOptimistic, useRef, useState } from "react";
import { beforeFirstSave, useUsualVisibility } from "@/components/ui/first-save";
import { Icon } from "@/components/ui/icon";
import { toast } from "@/components/ui/toast";
import {
  LIBRARY_STATUSES,
  type LibraryEntry,
  type LibraryStatus,
  STATUS_ICONS,
  statusLabel,
} from "@/lib/library";
import type { MediaType } from "@/lib/media";
import { removing } from "@/lib/removing";
import { VISIBILITIES, VISIBILITY } from "@/lib/visibility";
import { useTRPC } from "@/trpc/client";
import { FinishDialog } from "./finish-dialog";

type Entry = Pick<LibraryEntry, "status" | "visibility">;
type Removed = NonNullable<RouterOutputs["library"]["remove"]>;

type Props = {
  mediaId: string;
  type: MediaType;
  /** The title's name, for the confirmation. */
  title: string;
  entry: Entry | null;
  /** Whether the person has rated it. Finishing an unrated title asks for the rating first. */
  rated: boolean;
};

/**
 * The status control: one click puts a title in the person's library or moves it along, except
 * to finished, which asks for the rating that finishes it. Once a title is there, who can see
 * it and the way to take it out sit beside it.
 */
export function StatusControl({ mediaId, type, title, entry, rated }: Props) {
  const trpc = useTRPC();
  const router = useRouter();
  // Shows the change at once; the page's own copy takes over when it has loaded again.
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
        // A title new to the library is given the person's usual visibility by the server,
        // which knows the choice even when it was made a moment ago.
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
    // The button pressed may be about to go; keep the keyboard on the control.
    statuses.current?.querySelector("button")?.focus();
    startTransition(async () => {
      setShown(null);
      try {
        const removed = await removing((deleteReview) =>
          remove.mutateAsync({ mediaId, deleteReview }),
        );
        if (removed === undefined) return;
        // Taking a title out is one click, so putting it back as it was is too.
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
    // Pressing the status it already has takes it away again.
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

  function showToNext(current: Entry) {
    const next = VISIBILITIES[(VISIBILITIES.indexOf(current.visibility) + 1) % VISIBILITIES.length];
    if (!next) return;
    void change(
      { ...current, visibility: next },
      `Visible to: ${VISIBILITY[next].label.toLowerCase()}`,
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
        {LIBRARY_STATUSES.map((status) => (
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
      {shown && (
        <>
          <button
            type="button"
            className="btn btn--ghost btn--sm"
            title="Who can see this in your library"
            aria-label={`Who can see this in your library: ${VISIBILITY[shown.visibility].label}`}
            onClick={() => showToNext(shown)}
          >
            <Icon name={VISIBILITY[shown.visibility].icon} size="sm" />
            {VISIBILITY[shown.visibility].label}
          </button>
          <button type="button" className="btn btn--ghost btn--sm" onClick={takeOut}>
            <Icon name="x" size="sm" />
            Remove from library
          </button>
        </>
      )}
      {failed && (
        <p role="alert" className="error">
          Your library could not be updated. Check your connection and try again.
        </p>
      )}
      <FinishDialog
        title={finishing ? { mediaId, type, title } : null}
        onClose={(finished) => {
          setFinishing(false);
          if (!finished) return;
          // Shown at once, so the controls beside it act on the finished entry straight away.
          startTransition(() => {
            setShown({ status: "finished", visibility: shown?.visibility ?? usual });
            router.refresh();
          });
        }}
      />
    </>
  );
}
