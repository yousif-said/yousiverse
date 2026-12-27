"use client";

import { Dialog } from "@yousiverse/ui/components/dialog";
import dynamic from "next/dynamic";
import { usePathname } from "next/navigation";
import { useEffect, useSyncExternalStore } from "react";
import { Icon } from "@/components/ui/icon";

// The steps and their drawings load when the tour is opened, not with every page.
const TourDialog = dynamic(() => import("./tour-dialog").then((module) => module.TourDialog));

const seenKey = (userId: string) => `yousiverse:tour-seen:${userId}`;
const RETURN_KEY = "yousiverse:tour-return";

type State = {
  open: number | null;
  returnTo: number | null;
};

const CLOSED: State = { open: null, returnTo: null };
let state: State = CLOSED;
let focusBefore: Element | null = null;
const listeners = new Set<() => void>();

function change(next: Partial<State>) {
  state = { ...state, ...next };
  if (next.returnTo !== undefined) {
    if (next.returnTo === null) sessionStorage.removeItem(RETURN_KEY);
    else sessionStorage.setItem(RETURN_KEY, String(next.returnTo));
  }
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function openTour(step = 0) {
  focusBefore = document.activeElement;
  change({ open: step, returnTo: null });
}

function giveFocusBack() {
  const target =
    focusBefore instanceof HTMLElement && focusBefore.isConnected
      ? focusBefore
      : document.getElementById("main");
  target?.focus({ preventScroll: true });
}

export function returnToTour(step: number) {
  change({ returnTo: step });
}

function savedReturn(): number | null {
  const saved = Number(sessionStorage.getItem(RETURN_KEY) ?? Number.NaN);
  return Number.isInteger(saved) && saved >= 0 ? saved : null;
}

export function Tour({ userId }: { userId: string }) {
  const { open, returnTo } = useSyncExternalStore(
    subscribe,
    () => state,
    () => CLOSED,
  );
  const pathname = usePathname();

  useEffect(() => {
    const step = savedReturn();
    if (step !== null) change({ returnTo: step });
  }, []);

  useEffect(() => {
    if (pathname !== "/" || state.open !== null || state.returnTo !== null) return;
    if (localStorage.getItem(seenKey(userId)) === null) openTour();
  }, [pathname, userId]);

  function close() {
    localStorage.setItem(seenKey(userId), "seen");
    change({ open: null });
  }

  function leaveToTry(step: number) {
    focusBefore = null;
    localStorage.setItem(seenKey(userId), "seen");
    change({ open: null, returnTo: step });
  }

  return (
    <>
      <Dialog open={open !== null} onOpenChange={(isOpen) => !isOpen && close()}>
        {open !== null && (
          <TourDialog
            index={open}
            onGo={(step) => change({ open: step })}
            onClose={close}
            onClosed={giveFocusBack}
            onTry={leaveToTry}
          />
        )}
      </Dialog>
      {open === null && returnTo !== null && (
        <aside className="tour-return" aria-label="The tour">
          <button type="button" className="tour-return__go" onClick={() => openTour(returnTo)}>
            <Icon name="arrow-l" size="sm" />
            Back to the tour <span className="mono tour-return__at">· step {returnTo + 1}</span>
          </button>
          <button
            type="button"
            className="tour-return__x"
            aria-label="Dismiss tour reminder"
            onClick={() => change({ returnTo: null })}
          >
            <Icon name="x" size="sm" />
          </button>
        </aside>
      )}
    </>
  );
}

export function TakeTourButton({ className = "btn btn--primary" }: { className?: string }) {
  return (
    <button type="button" className={className} onClick={() => openTour()}>
      <Icon name="play" size="sm" />
      Take the tour
    </button>
  );
}
