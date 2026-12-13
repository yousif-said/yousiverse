"use client";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogTitle,
} from "@yousiverse/ui/components/dialog";
import { useSyncExternalStore } from "react";

type Question = {
  title: string;

  body?: string;

  confirm: string;
};
type Asked = Question & { answer: (yes: boolean) => void };

let asked: Asked | null = null;
const listeners = new Set<() => void>();

function change(next: Asked | null) {
  asked = next;
  for (const listener of listeners) listener();
}

export function confirmAction(question: Question): Promise<boolean> {
  return new Promise((resolve) => {
    asked?.answer(false);
    change({ ...question, answer: resolve });
  });
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function Confirmer() {
  const current = useSyncExternalStore(
    subscribe,
    () => asked,
    () => null,
  );
  const answer = (yes: boolean) => {
    current?.answer(yes);
    change(null);
  };

  return (
    <Dialog open={current !== null} onOpenChange={(open) => !open && answer(false)}>
      <DialogContent>
        <DialogTitle>{current?.title}</DialogTitle>
        {current?.body && <DialogDescription>{current.body}</DialogDescription>}
        <DialogFooter>
          <button type="button" className="btn btn--ghost" onClick={() => answer(false)}>
            Cancel
          </button>
          <button type="button" className="btn btn--primary" onClick={() => answer(true)}>
            {current?.confirm}
          </button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
