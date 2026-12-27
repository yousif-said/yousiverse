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
  value: number | null;
  onChange: (next: number) => void;
  onEnter?: () => void;
  onEscape?: () => void;
  ref?: React.Ref<HTMLDivElement>;
  className?: string;
  /** Drawn behind the ruler, as part of the slider. */
  children?: React.ReactNode;
  /** Anything that can be pressed: beside the slider, never inside it. */
  above?: React.ReactNode;
};

export function RatingScale({
  value,
  onChange,
  onEnter,
  onEscape,
  ref,
  className,
  children,
  above,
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

  const slider = (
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
  if (!above) return slider;
  return (
    <div className="dial__track">
      {slider}
      {above}
    </div>
  );
}
