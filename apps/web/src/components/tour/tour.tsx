"use client";

import { Dialog, DialogContent, DialogTitle } from "@yousiverse/ui/components/dialog";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { type KeyboardEvent, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Icon } from "@/components/ui/icon";
import { TOUR_STEPS } from "./steps";

const LAST = TOUR_STEPS.length - 1;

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

function savedReturn(): number | null {
  const saved = Number(sessionStorage.getItem(RETURN_KEY) ?? Number.NaN);
  return Number.isInteger(saved) && saved >= 0 && saved <= LAST ? saved : null;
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

  onTry?: (step: number) => void;

  finish: React.ReactNode;
  nextRef?: React.Ref<HTMLButtonElement>;
};

function TourStep({ index, onGo, onTry, finish, nextRef }: StepProps) {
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
          {step.text && <p className="lede">{step.text}</p>}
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
          {!isFirst && (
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

function arrowKeys(index: number, onGo: (step: number) => void) {
  return (event: KeyboardEvent) => {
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

export function TakeTourButton({ className = "btn btn--primary" }: { className?: string }) {
  return (
    <button type="button" className={className} onClick={() => openTour()}>
      <Icon name="play" size="sm" />
      Take the tour
    </button>
  );
}
