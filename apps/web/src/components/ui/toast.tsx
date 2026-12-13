"use client";

import { useSyncExternalStore } from "react";
import { Icon } from "./icon";

type Action = { label: string; run: () => void };
type Toast = {
  id: number;
  message: React.ReactNode;
  failed: boolean;
  action?: Action;
  leaving: boolean;
};
type Options = {
  failed?: boolean;

  action?: Action;
};

const SHOWN_MS = 2600;

const SHOWN_LONGER_MS = 7000;
const LEAVING_MS = 400;

let toasts: Toast[] = [];
let nextId = 1;
const listeners = new Set<() => void>();

function change(next: Toast[]) {
  toasts = next;
  for (const listener of listeners) listener();
}

function dismiss(id: number) {
  change(toasts.map((item) => (item.id === id ? { ...item, leaving: true } : item)));
  setTimeout(() => change(toasts.filter((item) => item.id !== id)), LEAVING_MS);
}

export function toast(message: React.ReactNode, options?: Options | null): void {
  const { failed = false, action } = options ?? {};
  const id = nextId++;
  change([...toasts, { id, message, failed, action, leaving: false }]);
  setTimeout(() => dismiss(id), failed || action ? SHOWN_LONGER_MS : SHOWN_MS);
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

const none: Toast[] = [];

export function Toaster() {
  const shown = useSyncExternalStore(
    subscribe,
    () => toasts,
    () => none,
  );
  return (
    <div className="toasts" role="status" aria-live="polite">
      {shown.map(({ id, message, failed, action, leaving }) => (
        <div key={id} className={`toast${failed ? " toast--failed" : ""}${leaving ? " out" : ""}`}>
          <Icon name={failed ? "info" : "check"} size="sm" />
          <span>{message}</span>
          {action && (
            <button
              type="button"
              className="link"
              onClick={() => {
                action.run();
                dismiss(id);
              }}
            >
              {action.label}
            </button>
          )}
        </div>
      ))}
    </div>
  );
}
