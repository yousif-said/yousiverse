"use client";

import { useMutation } from "@tanstack/react-query";
import { DialogClose, DialogFooter } from "@yousiverse/ui/components/dialog";
import { cn } from "cn";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { type ReactNode, useRef, useState } from "react";
import { Avatar } from "@/components/ui/avatar";
import { beforeFirstSave } from "@/components/ui/first-save";
import { Icon } from "@/components/ui/icon";
import { toast } from "@/components/ui/toast";
import { formatRating, pluralize } from "@/lib/format";
import { profilePath } from "@/lib/profile";
import type { Target } from "@/lib/targets";
import { useTRPC } from "@/trpc/client";
import { MAX_RATING } from "./rating-dial-scale";
import { useRatingDraft } from "./rating-draft";
import { percentAlong, RatingScale } from "./rating-scale";

type Props = {
  target: Target;
  /** The viewer's own rating in quarter points. Null when they have not rated this. */
  initialValue: number | null;
  /** How many people gave each half point, 0 to 10: 21 counts. */
  bars: number[];
  /** What the people the viewer follows rated this, in quarter points. */
  following: { username: string; name: string | null; picture: string | null; value: number }[];
  /** Everyone's average in quarter points, and how many ratings it is made of. */
  average: number | null;
  count: number;
  /** What a first rating also does, told once it has: "Marked as watched". */
  alsoDone: string;
  /** What a rating is kept by, so that it can be changed but not cleared. Null when nothing is. */
  keptBy: "status" | "review" | null;
  /**
   * Inside a dialog, Save and Cancel are the dialog's own buttons, with `aside` before them,
   * and saving closes it through `onSaved`.
   */
  inDialog?: { aside: ReactNode; onSaved: () => void };
};

const SAVED_SHOWN_MS = 1800;
const HALF_POINTS = Array.from({ length: MAX_RATING / 2 + 1 }, (_, index) => index);
const outOfTen = (quarterPoints: number) => (quarterPoints / 4).toFixed(1);

/** Everyone's ratings as 21 bars, lit up to the viewer's own rating. */
function Histogram({ bars, value }: { bars: number[]; value: number | null }) {
  const peak = Math.max(...bars, 1);
  return (
    <div className="dial__hist" style={{ left: "-2.5%", right: "-2.5%" }}>
      {HALF_POINTS.map((halfPoint) => (
        <i
          key={halfPoint}
          className={value !== null && halfPoint * 2 <= value ? "on" : undefined}
          style={{ height: `${Math.max(3, ((bars[halfPoint] ?? 0) / peak) * 100)}%` }}
        />
      ))}
    </div>
  );
}

/**
 * The rating instrument: your rating on a ruler laid over how everyone else rated. Moving the
 * needle changes nothing until Save is pressed, on every device, so a slip of the hand is
 * never a rating.
 */
export function RatingDialControl({
  target,
  initialValue,
  bars,
  following,
  average,
  count,
  alsoDone,
  keptBy,
  inDialog,
}: Props) {
  const trpc = useTRPC();
  const router = useRouter();
  const [stored, setStored] = useState(initialValue);
  const [value, setValue] = useState(initialValue);
  const [confirmation, setConfirmation] = useState({ word: "Saved", shown: false });
  const [failed, setFailed] = useState(false);
  const hideConfirmation = useRef<ReturnType<typeof setTimeout>>(undefined);
  const scale = useRef<HTMLDivElement>(null);
  const save = useMutation(trpc.ratings.save.mutationOptions());
  const remove = useMutation(trpc.ratings.remove.mutationOptions());
  const busy = save.isPending || remove.isPending;
  const unsaved = value !== stored;
  const clearable = keptBy === null;
  const { setDraft } = useRatingDraft();

  function settle(next: number | null, word: string) {
    setStored(next);
    setValue(next);
    setDraft(null);
    setConfirmation({ word, shown: true });
    clearTimeout(hideConfirmation.current);
    hideConfirmation.current = setTimeout(
      () => setConfirmation((current) => ({ ...current, shown: false })),
      SAVED_SHOWN_MS,
    );
    router.refresh();
  }

  async function saveRating() {
    if (value === null || !unsaved || busy) return;
    if (!(await beforeFirstSave())) return;
    setFailed(false);
    try {
      const done = await save.mutateAsync({ target, value });
      if (done.finished || done.watched) toast(alsoDone);
      else if (inDialog) toast("Rating saved");
    } catch {
      setFailed(true);
      return;
    }
    settle(value, "Saved");
    inDialog?.onSaved();
  }

  async function clear() {
    setFailed(false);
    try {
      await remove.mutateAsync({ target });
    } catch (error) {
      const { data } = error as { data?: { code?: string } };
      if (data?.code === "PRECONDITION_FAILED") {
        toast("Delete your review first, then clear the rating.", { failed: true });
      } else setFailed(true);
      return;
    }
    settle(null, "Cleared");
    scale.current?.focus({ preventScroll: true });
  }

  function putBack() {
    setValue(stored);
    setDraft(null);
  }

  function move(next: number) {
    setValue(next);
    setDraft(next);
    setFailed(false);
    setConfirmation((current) => ({ ...current, shown: false }));
  }

  const rated = value !== null;
  const followingAverage =
    following.reduce((sum, rating) => sum + rating.value, 0) / (following.length || 1);

  const dial = (
    <section className="dial" aria-label="Your rating">
      <div className="dial__read">
        <span className="label">Your rating</span>
        <div className={cn("dial__num", !rated && "is-empty")}>
          {rated ? formatRating(value) : "–"}
        </div>
        {unsaved && inDialog ? (
          <div className="dial__sub">
            <span className="dial__state">Not saved yet</span>
          </div>
        ) : unsaved ? (
          <div className="dial__sub">
            <button
              type="button"
              className="btn btn--primary btn--sm"
              disabled={busy}
              onClick={saveRating}
            >
              Save rating
            </button>
            <button
              type="button"
              className="btn btn--ghost btn--sm"
              disabled={busy}
              onClick={putBack}
            >
              Cancel
            </button>
          </div>
        ) : (
          <div className="dial__sub">
            <span className="dial__state">{rated ? "out of 10" : "Not rated yet"}</span>
            <span className={cn("dial__saved", confirmation.shown && "on")} aria-hidden="true">
              <Icon name="check" size="sm" />
              {confirmation.word}
            </span>
            {rated && clearable && (
              <button
                type="button"
                className="link dial__clear"
                aria-label="Clear rating"
                disabled={busy}
                onClick={clear}
              >
                Clear
              </button>
            )}
          </div>
        )}
        <span className="sr-only" role="status">
          {unsaved ? "Not saved yet" : confirmation.shown && confirmation.word}
        </span>
      </div>

      <RatingScale
        ref={scale}
        value={value}
        onChange={move}
        onEnter={saveRating}
        onEscape={putBack}
      >
        {/*
          A slider's contents are hidden from assistive technology, so these marks are for
          the pointer only. The footer says the same in words.
        */}
        <div className="dial__friends">
          {following.map(({ username, name, picture, value: theirs }) => (
            <Link
              key={username}
              href={profilePath(username)}
              tabIndex={-1}
              aria-hidden="true"
              style={{ position: "absolute", left: percentAlong(theirs) }}
              onPointerDown={(event) => event.stopPropagation()}
            >
              <Avatar
                username={username}
                name={name}
                picture={picture}
                title={`${name ?? `@${username}`} rated it ${formatRating(theirs)}`}
              />
            </Link>
          ))}
        </div>
        <Histogram bars={bars} value={value} />
      </RatingScale>

      {failed && (
        <p role="alert" className="error dial__error">
          Your rating could not be saved. Check your connection and try again.
        </p>
      )}

      <div className="dial__foot">
        {average === null ? (
          <span>No ratings yet.</span>
        ) : (
          <span>
            Everyone <b>{outOfTen(average)}</b> from {pluralize(count, "rating")}
          </span>
        )}
        {following.length > 0 && (
          <span>
            Following <b>{outOfTen(followingAverage)}</b> from{" "}
            {pluralize(following.length, "rating")}
          </span>
        )}
        <span className="dimmer" style={{ marginLeft: "auto" }}>
          {rated && !clearable && !unsaved
            ? keptBy === "review"
              ? "To clear your rating, delete your review first"
              : "To clear your rating, change the status first"
            : "Drag, click, or use the arrow keys, then save"}
        </span>
      </div>
    </section>
  );
  if (!inDialog) return dial;

  return (
    <>
      {dial}
      <DialogFooter>
        {inDialog.aside}
        <DialogClose asChild>
          <button type="button" className="btn btn--ghost">
            Cancel
          </button>
        </DialogClose>
        <button
          type="button"
          className="btn btn--primary"
          disabled={!unsaved || value === null || busy}
          onClick={saveRating}
        >
          Save rating
        </button>
      </DialogFooter>
    </>
  );
}
