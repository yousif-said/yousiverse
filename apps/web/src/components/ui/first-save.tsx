"use client";

import { useMutation } from "@tanstack/react-query";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogTitle,
} from "@yousiverse/ui/components/dialog";
import { createContext, useContext, useEffect, useId, useState, useSyncExternalStore } from "react";
import { Segmented } from "@/components/together/segmented";
import { VISIBILITY_CHOICES, type Visibility } from "@/lib/visibility";
import { useTRPC } from "@/trpc/client";

/** True once the person has said who sees what they add. Kept in step by `FirstSave`. */
let chosen = true;
let waiting: ((goAhead: boolean) => void) | null = null;
const listeners = new Set<() => void>();

function change(next: typeof waiting) {
  waiting = next;
  for (const listener of listeners) listener();
}

/**
 * Called before anything of the person's is saved. The first time, it asks who should see what
 * they add and waits for the answer; every time after, it goes straight ahead. Resolves false
 * when they close the question without answering, and then nothing should be saved.
 */
export function beforeFirstSave(): Promise<boolean> {
  if (chosen) return Promise.resolve(true);
  return new Promise((resolve) => {
    waiting?.(false);
    change(resolve);
  });
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

const Usual = createContext<Visibility>("public");

/** Who sees what the person adds unless they say otherwise: what a visibility control starts on. */
export function useUsualVisibility(): Visibility {
  return useContext(Usual);
}

type Props = {
  /** The person's choice so far. Null until they have made one. */
  usual: Visibility | null;
  children: React.ReactNode;
};

/**
 * Holds the person's usual visibility for everything inside it, and is where the first-save
 * question appears. Rendered once, by the app shell.
 */
export function FirstSave({ usual: stored, children }: Props) {
  const trpc = useTRPC();
  const choiceId = useId();
  const [usual, setUsual] = useState(stored);
  const [picked, setPicked] = useState<Visibility>("public");
  const save = useMutation(trpc.profiles.setDefaultVisibility.mutationOptions());
  const asking = useSyncExternalStore(
    subscribe,
    () => waiting !== null,
    () => false,
  );
  // The account page changes it too; a fresh page brings the new value.
  const [seen, setSeen] = useState(stored);
  if (seen !== stored) {
    setSeen(stored);
    if (stored !== null) setUsual(stored);
  }
  useEffect(() => {
    chosen = usual !== null;
  }, [usual]);

  const answer = (goAhead: boolean) => {
    waiting?.(goAhead);
    change(null);
  };

  async function choose() {
    try {
      await save.mutateAsync({ visibility: picked });
    } catch {
      return;
    }
    chosen = true;
    setUsual(picked);
    answer(true);
  }

  return (
    <Usual value={usual ?? "public"}>
      {children}
      <Dialog open={asking} onOpenChange={(open) => !open && answer(false)}>
        <DialogContent>
          <DialogTitle>Who should see what you add?</DialogTitle>
          <DialogDescription>
            This is your usual setting for your library, reviews, and lists. You can choose
            differently for any one thing, and change this on your account's Privacy page.
          </DialogDescription>
          <span id={choiceId} className="sr-only">
            Who should see what you add
          </span>
          <Segmented
            labelledBy={choiceId}
            options={VISIBILITY_CHOICES}
            value={picked}
            onChange={setPicked}
          />
          {save.isError && (
            <p role="alert" className="error">
              That did not save. Check your connection and try again.
            </p>
          )}
          <DialogFooter>
            <button type="button" className="btn btn--ghost" onClick={() => answer(false)}>
              Cancel
            </button>
            <button
              type="button"
              className="btn btn--primary"
              disabled={save.isPending}
              onClick={choose}
            >
              Save and continue
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Usual>
  );
}
