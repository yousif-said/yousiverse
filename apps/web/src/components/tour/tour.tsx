"use client";

import { Dialog, DialogContent, DialogTitle } from "@yousiverse/ui/components/dialog";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { type KeyboardEvent, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Icon } from "@/components/ui/icon";
import { TOUR_STEPS } from "./steps";

const LAST = TOUR_STEPS.length - 1;
/** Kept per browser, so someone who signs in on a second device sees the tour there once too. */
const seenKey = (userId: string) => `yousiverse:tour-seen:${userId}`;
/** The step someone left to try something, kept per tab so the way back survives a reload. */
const RETURN_KEY = "yousiverse:tour-return";

type State = {
  /** The step shown, or null when the tour is closed. */
  open: number | null;
  /** The step to come back to after trying something out, or null when there is none. */
  returnTo: number | null;
};

const CLOSED: State = { open: null, returnTo: null };
let state: State = CLOSED;
/** What had focus before the tour opened, to give it back when it closes. */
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

/** Opens the tour at a step (the first by default). Works on any page of someone signed in. */
export function openTour(step = 0) {
  focusBefore = document.activeElement;
  change({ open: step, returnTo: null });
}

function savedReturn(): number | null {
  const saved = Number(sessionStorage.getItem(RETURN_KEY) ?? Number.NaN);
  return Number.isInteger(saved) && saved >= 0 && saved <= LAST ? saved : null;
}

/**
 * The tour as a dialog, and the pill that leads back into it after "Try it". Rendered once, by
 * the app shell, for someone signed in. It opens by itself on Home for someone who has not seen
 * it in this browser; closing it, finishing it, or leaving to try a step counts as seen.
 */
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
            onTry={leaveToTry}
          />
        )}
      </Dialog>
      {open === null && returnTo !== null && (
        <aside className="tour-return" aria-label="The tour">
          <button type="button" className="tour-return__go" onClick={() => openTour(returnTo)}>
            <Icon name="arrow-l" size="sm" />
            Back to the tour{" "}
            <span className="mono tour-return__at">
              · step {returnTo + 1} of {TOUR_STEPS.length}
            </span>
          </button>
          <button
            type="button"
            className="tour-return__x"
            aria-label="Dismiss the way back to the tour"
            onClick={() => change({ returnTo: null })}
          >
            <Icon name="x" size="sm" />
          </button>
        </aside>
      )}
    </>
  );
}

type StepProps = {
  index: number;
  onGo: (step: number) => void;
  /** Called on "Try it"; without it the step has no way out to its page. */
  onTry?: (step: number) => void;
  /** What sits where Back would on the first step (Skip in the dialog). */
  start?: React.ReactNode;
  /** What replaces Next on the last step. */
  finish: React.ReactNode;
  nextRef?: React.Ref<HTMLButtonElement>;
};

/** One step with its controls: the same in the dialog and on the Help page. */
function TourStep({ index, onGo, onTry, start, finish, nextRef }: StepProps) {
  const step = TOUR_STEPS[index];
  if (!step) return null;
  const isFirst = index === 0;
  const isLast = index === LAST;

  return (
    <>
      <div className="tour__step">
        <div className="tour__fig">{step.figure}</div>
        <section
          className="tour__body"
          aria-live="polite"
          aria-label={`Step ${index + 1} of ${TOUR_STEPS.length}`}
        >
          <span className="tour__count" aria-hidden="true">
            {index + 1} / {TOUR_STEPS.length}
          </span>
          <h2 className="d2">{step.title}</h2>
          <p className="lede">{step.text}</p>
          {step.tryIt && onTry && (
            <Link
              className="btn btn--primary btn--lg tour__try"
              href={step.tryIt.href}
              onClick={() => onTry(index)}
            >
              {step.tryIt.label}
              <Icon name="arrow-r" />
            </Link>
          )}
        </section>
      </div>

      <div className="tour__foot">
        <div className="tour__dots">
          {TOUR_STEPS.map((dot, at) => (
            <button
              key={dot.id}
              type="button"
              className="tour__dot"
              aria-label={`Step ${at + 1}: ${dot.title}`}
              aria-current={at === index ? "step" : undefined}
              onClick={() => onGo(at)}
            />
          ))}
        </div>
        <div className="tour__nav">
          {isFirst ? (
            start
          ) : (
            <button type="button" className="btn btn--ghost" onClick={() => onGo(index - 1)}>
              Back
            </button>
          )}
          {isLast ? (
            finish
          ) : (
            <button
              ref={nextRef}
              type="button"
              className="btn btn--soft"
              onClick={() => onGo(index + 1)}
            >
              Next
            </button>
          )}
        </div>
      </div>
    </>
  );
}

/** The arrow keys move between steps, wherever the tour is shown. */
function arrowKeys(index: number, onGo: (step: number) => void) {
  return (event: KeyboardEvent) => {
    // They move the needle instead while it has the keyboard.
    if (event.target instanceof HTMLInputElement) return;
    if (event.key === "ArrowRight" && index < LAST) onGo(index + 1);
    else if (event.key === "ArrowLeft" && index > 0) onGo(index - 1);
    else return;
    event.preventDefault();
  };
}

type DialogProps = {
  index: number;
  onGo: (step: number) => void;
  onClose: () => void;
  onTry: (step: number) => void;
};

function TourDialog({ index, onGo, onClose, onTry }: DialogProps) {
  const nextRef = useRef<HTMLButtonElement>(null);

  return (
    <DialogContent
      className="tour"
      onKeyDown={arrowKeys(index, onGo)}
      onOpenAutoFocus={(event) => {
        event.preventDefault();
        nextRef.current?.focus();
      }}
      onCloseAutoFocus={(event) => {
        event.preventDefault();
        const target =
          focusBefore instanceof HTMLElement && focusBefore.isConnected
            ? focusBefore
            : document.getElementById("main");
        target?.focus({ preventScroll: true });
      }}
    >
      <DialogTitle className="sr-only">Tour of Yousiverse</DialogTitle>
      <button
        type="button"
        className="iconbtn iconbtn--sm tour__close"
        aria-label="Close the tour"
        onClick={onClose}
      >
        <Icon name="x" size="sm" />
      </button>
      <TourStep
        index={index}
        onGo={onGo}
        onTry={onTry}
        nextRef={nextRef}
        start={
          <button type="button" className="btn btn--ghost" onClick={onClose}>
            Skip
          </button>
        }
        finish={
          <button type="button" className="btn btn--primary" onClick={onClose}>
            Done
          </button>
        }
      />
    </DialogContent>
  );
}

const stepAt = (hash: string) => TOUR_STEPS.findIndex((step) => `#${step.id}` === hash);

/**
 * The tour as the Help page, one step at a time, for visitors as well as people signed in. Each
 * step has its own address (`/help#lists`). Only someone signed in gets "Try it", which leaves the
 * same way back to the tour as the dialog does.
 */
export function HelpTour({ signedIn }: { signedIn: boolean }) {
  const [index, setIndex] = useState(0);

  useEffect(() => {
    const follow = () => {
      const at = stepAt(window.location.hash);
      if (at >= 0) setIndex(at);
    };
    follow();
    window.addEventListener("hashchange", follow);
    return () => window.removeEventListener("hashchange", follow);
  }, []);

  function go(step: number) {
    setIndex(step);
    // Keeps the router's own state in the history entry; only the address's step changes.
    window.history.replaceState(window.history.state, "", `#${TOUR_STEPS[step]?.id}`);
  }

  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: the arrow keys add to Back and Next, which are buttons.
    <div className="tour tour--page" onKeyDown={arrowKeys(index, go)}>
      <TourStep
        index={index}
        onGo={go}
        onTry={signedIn ? (step) => change({ returnTo: step }) : undefined}
        finish={
          <Link className="btn btn--primary" href="/">
            {signedIn ? "Go to Home" : "Sign in to start"}
          </Link>
        }
      />
    </div>
  );
}

/** Opens the tour from a page, such as Home for an empty library. */
export function TakeTourButton({ className = "btn btn--primary" }: { className?: string }) {
  return (
    <button type="button" className={className} onClick={() => openTour()}>
      <Icon name="play" size="sm" />
      Take the tour
    </button>
  );
}
