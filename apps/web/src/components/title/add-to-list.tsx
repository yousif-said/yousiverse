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
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { Icon } from "@/components/ui/icon";
import { toast } from "@/components/ui/toast";
import { pluralize } from "@/lib/format";
import { MEDIA, type MediaType } from "@/lib/media";
import { VISIBILITIES, VISIBILITY, type Visibility } from "@/lib/visibility";
import { useTRPC } from "@/trpc/client";
import { CheckRow } from "./check-row";
import { useTicks } from "./use-ticks";

type OwnList = {
  id: string;
  name: string;
  visibility: Visibility;
  itemCount: number;
  /** The kinds of title the list is for. Empty for any kind. */
  mediaTypes: MediaType[];
  /** Whether the list holds this title. */
  contains: boolean;
};

type Props = {
  mediaId: string;
  /** The title's name, shown under the dialog's heading. */
  title: string;
  type: MediaType;
  lists: OwnList[];
};

/** What the toast says once Save has stored the ticks. */
function saved(added: OwnList[], removed: OwnList[]): string {
  const [only, ...rest] = [...added, ...removed];
  if (!only || rest.length > 0) return "Lists updated";
  return added.length > 0 ? `Added to ${only.name}` : `Removed from ${only.name}`;
}

/**
 * Puts a title on the signed-in person's lists or takes it off, and makes a new list for it.
 * The ticks are only a choice until Save is pressed; closing any other way forgets them.
 */
export function AddToList({ mediaId, title, type, lists: stored }: Props) {
  const trpc = useTRPC();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  // Lists made here, shown until the page behind brings them back with the rest.
  const [made, setMade] = useState<OwnList[]>([]);
  const [creating, setCreating] = useState(false);
  const [problem, setProblem] = useState<string>();
  const addItem = useMutation(trpc.lists.addItem.mutationOptions());
  const removeItem = useMutation(trpc.lists.removeItem.mutationOptions());
  const lists = [
    ...stored,
    ...made.filter((list) => !stored.some((other) => other.id === list.id)),
  ].sort((a, b) => a.name.localeCompare(b.name));
  const ticks = useTicks(lists.filter((list) => list.contains).map((list) => list.id));
  const among = (ids: string[]) => lists.filter((list) => ids.includes(list.id));

  function created(list: OwnList) {
    setMade((current) => [...current, list]);
    ticks.tick(list.id, true);
    setCreating(false);
    toast("List created");
    router.refresh();
  }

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
        ...added.map((list) => addItem.mutateAsync({ listId: list.id, mediaId })),
        ...removed.map((list) => removeItem.mutateAsync({ listId: list.id, mediaId })),
      ]);
      toast(saved(added, removed));
      setOpen(false);
    } catch {
      setProblem("The lists could not be updated. Check your connection and try again.");
    }
    router.refresh();
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (next) ticks.reset();
        setOpen(next);
        setCreating(false);
        setProblem(undefined);
      }}
    >
      <DialogTrigger asChild>
        <button type="button" className="btn btn--sm btn--soft">
          <Icon name="plus" size="sm" />
          Add to a list
        </button>
      </DialogTrigger>
      <DialogContent>
        {creating ? (
          <NewList onCreated={created} onCancel={() => setCreating(false)} />
        ) : (
          <>
            <div>
              <DialogTitle>Add to a list</DialogTitle>
              <DialogDescription>{title}</DialogDescription>
            </div>
            {lists.length === 0 ? (
              <p className="dim">You have no lists yet. Make the first one for this.</p>
            ) : (
              <ul className="rows">
                {lists.map((list) => {
                  const takesIt =
                    list.contains || list.mediaTypes.length === 0 || list.mediaTypes.includes(type);
                  return (
                    <CheckRow
                      key={list.id}
                      checked={ticks.isTicked(list.id)}
                      onChange={(on) => ticks.tick(list.id, on)}
                      disabled={!takesIt}
                      name={list.name}
                      sub={
                        takesIt
                          ? `${pluralize(list.itemCount, "title")} · ${VISIBILITY[list.visibility].label}`
                          : `Not for ${MEDIA[type].plural}`
                      }
                    />
                  );
                })}
              </ul>
            )}
            {problem && (
              <p role="alert" className="error">
                {problem}
              </p>
            )}
            <DialogFooter className="flex-wrap">
              <button
                type="button"
                className="btn btn--ghost mr-auto"
                onClick={() => setCreating(true)}
              >
                <Icon name="plus" size="sm" />
                New list
              </button>
              <DialogClose asChild>
                <button type="button" className="btn btn--ghost">
                  Cancel
                </button>
              </DialogClose>
              <button
                type="button"
                className="btn btn--primary"
                disabled={addItem.isPending || removeItem.isPending}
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

type NewListProps = { onCreated: (list: OwnList) => void; onCancel: () => void };

/** The form for a new list, shown in place of the lists. It comes back ticked, for Save. */
function NewList({ onCreated, onCancel }: NewListProps) {
  const trpc = useTRPC();
  const nameId = useId();
  const descriptionId = useId();
  const [visibility, setVisibility] = useState<Visibility>("public");
  const [failed, setFailed] = useState(false);
  const create = useMutation(trpc.lists.create.mutationOptions());
  const nameField = useRef<HTMLInputElement>(null);
  useEffect(() => nameField.current?.focus(), []);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const name = String(form.get("name")).trim();
    if (!name) return;
    setFailed(false);
    try {
      const { id } = await create.mutateAsync({
        name,
        description: String(form.get("description")),
        visibility,
      });
      onCreated({ id, name, visibility, itemCount: 0, mediaTypes: [], contains: false });
    } catch {
      setFailed(true);
    }
  }

  return (
    <form onSubmit={submit} className="contents">
      <DialogTitle>New list</DialogTitle>
      <div className="field">
        <label htmlFor={nameId}>Name</label>
        <input
          className="input"
          id={nameId}
          ref={nameField}
          name="name"
          required
          maxLength={80}
          placeholder="Rainy-day rewatches"
        />
      </div>
      <div className="field">
        <label htmlFor={descriptionId}>
          Description <span className="hint">(optional)</span>
        </label>
        <textarea
          className="textarea"
          id={descriptionId}
          name="description"
          maxLength={500}
          style={{ minHeight: 80 }}
        />
      </div>
      <div className="field">
        <span>Who can see it</span>
        {/* biome-ignore lint/a11y/useSemanticElements: a fieldset cannot be laid out as this strip. */}
        <div className="seg" role="group" aria-label="Who can see it">
          {VISIBILITIES.map((choice) => (
            <button
              key={choice}
              type="button"
              aria-pressed={visibility === choice}
              onClick={() => setVisibility(choice)}
            >
              <Icon name={VISIBILITY[choice].icon} size="sm" />
              {VISIBILITY[choice].label}
            </button>
          ))}
        </div>
      </div>
      {failed && (
        <p role="alert" className="error">
          The list could not be created. Check your connection and try again.
        </p>
      )}
      <DialogFooter>
        <button type="button" className="btn btn--ghost" onClick={onCancel}>
          Cancel
        </button>
        <button type="submit" className="btn btn--primary" disabled={create.isPending}>
          Create list
        </button>
      </DialogFooter>
    </form>
  );
}
