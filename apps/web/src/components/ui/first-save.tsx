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
import { VISIBILITY_CHOICES, type Visibility } from "@/lib/visibility";
import { useTRPC } from "@/trpc/client";
import { Segmented } from "./segmented";

let chosen = true;
let waiting: ((goAhead: boolean) => void) | null = null;
const listeners = new Set<() => void>();

function change(next: typeof waiting) {
  waiting = next;
  for (const listener of listeners) listener();
}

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

export function useUsualVisibility(): Visibility {
  return useContext(Usual);
}

type Props = {
  usual: Visibility | null;
  children: React.ReactNode;
};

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
            This is your default setting for your library, reviews, and lists. Change anytime in
            Settings, under Privacy.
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
