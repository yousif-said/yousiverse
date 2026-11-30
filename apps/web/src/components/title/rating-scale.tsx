"use client";

import { useState } from "react";
import { formatRating } from "@/lib/format";
import { MAX_RATING, ratingAfterKey, ratingAlong } from "./rating-dial-scale";

const QUARTER_POINTS = Array.from({ length: MAX_RATING + 1 }, (_, index) => index);
const WHOLE_POINTS = Array.from({ length: MAX_RATING / 4 + 1 }, (_, index) => index);

export const percentAlong = (quarterPoints: number) => `${quarterPoints * (100 / MAX_RATING)}%`;

function ratingUnder(event: React.PointerEvent<HTMLElement>): number {
  const box = event.currentTarget.getBoundingClientRect();
  return ratingAlong((event.clientX - box.left) / box.width);
}

function Ruler() {
  return (
    <>
      <div className="dial__base" />
      <div className="dial__ticks">
        {QUARTER_POINTS.map((quarter) => (
          <i
            key={quarter}
            className={quarter % 4 === 0 ? "whole" : quarter % 2 === 0 ? "half" : undefined}
            style={{ left: percentAlong(quarter) }}
          />
        ))}
      </div>
      <div className="dial__nums">
        {WHOLE_POINTS.map((point) => (
          <span key={point} style={{ left: percentAlong(point * 4) }}>
            {point}
          </span>
        ))}
      </div>
    </>
  );
}

type Props = {
  /** The rating shown, in quarter points. Null before there is one. */
  value: number | null;
  /** Called as the needle moves. Nothing is saved here: whoever uses the scale saves. */
  onChange: (next: number) => void;
  /** Enter on the scale, for saving without leaving the keyboard. */
  onEnter?: () => void;
  /** Escape on the scale, for putting the needle back. */
  onEscape?: () => void;
  ref?: React.Ref<HTMLDivElement>;
  className?: string;
  /** Drawn behind the ruler: everyone's ratings, or the marks of people the viewer follows. */
  children?: React.ReactNode;
};

/**
 * The ruler a rating is set on, out of 10 in quarter points: drag, click, or use the arrow
 * keys. It only moves the needle. A rating is saved by the Save button of whatever holds it.
 */
export function RatingScale({
  value,
  onChange,
  onEnter,
  onEscape,
  ref,
  className,
  children,
}: Props) {
  const [dragging, setDragging] = useState(false);
  const rated = value !== null;

  function startDragging(event: React.PointerEvent<HTMLDivElement>) {
    if (event.button !== 0) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    event.currentTarget.focus({ preventScroll: true });
    setDragging(true);
    onChange(ratingUnder(event));
  }

  function drag(event: React.PointerEvent<HTMLDivElement>) {
    if (!dragging) return;
    // A release can be missed (the pointer let go over something else, or capture was lost),
    // so a move with the button up ends the drag instead of following the pointer around.
    if ((event.buttons & 1) === 0) setDragging(false);
    else onChange(ratingUnder(event));
  }

  function pressKey(event: React.KeyboardEvent) {
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    if (event.key === "Enter" && onEnter) {
      event.preventDefault();
      onEnter();
      return;
    }
    if (event.key === "Escape" && onEscape) {
      onEscape();
      return;
    }
    const next = ratingAfterKey(event.key, value);
    if (next === null) return;
    event.preventDefault();
    onChange(next);
  }

  return (
    <div
      ref={ref}
      className={className ? `dial__scale ${className}` : "dial__scale"}
      data-dragging={dragging || undefined}
      role="slider"
      tabIndex={0}
      aria-label="Your rating out of 10"
      aria-valuemin={0}
      aria-valuemax={10}
      aria-valuenow={rated ? value / 4 : 0}
      aria-valuetext={rated ? `${formatRating(value)} out of 10` : "Not rated"}
      onPointerDown={startDragging}
      onPointerMove={drag}
      onPointerUp={() => setDragging(false)}
      onPointerCancel={() => setDragging(false)}
      onLostPointerCapture={() => setDragging(false)}
      onKeyDown={pressKey}
    >
      {children}
      <Ruler />
      <div
        className="dial__needle"
        hidden={!rated}
        style={{ left: percentAlong(value ?? MAX_RATING / 2) }}
      />
    </div>
  );
}
