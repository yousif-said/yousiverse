"use client";

import { cn } from "cn";
import { Children, useRef, useState } from "react";
import { Icon } from "./icon";

type Props = {
  label: string;
  className?: string;
  children: React.ReactNode;
};

/** How far a finger goes sideways before letting go turns the deck. */
const SWIPE_PX = 48;

type Swipe = { pointerId: number; x: number; y: number };

export function Deck({ label, className, children }: Props) {
  const slides = Children.toArray(children);
  const [chosen, setShown] = useState(0);
  const [cameFrom, setCameFrom] = useState<"left" | "right">();
  const [pulled, setPulled] = useState(0);
  const swipe = useRef<Swipe>(null);
  // A slide can go while the deck is open (its title was finished, or filtered out).
  const shown = Math.min(chosen, slides.length - 1);

  function step(by: 1 | -1) {
    setCameFrom(by === 1 ? "right" : "left");
    setShown((shown + by + slides.length) % slides.length);
  }

  function pull(event: React.PointerEvent) {
    const { current } = swipe;
    if (current?.pointerId !== event.pointerId) return;
    const across = event.clientX - current.x;
    if (Math.abs(across) > Math.abs(event.clientY - current.y)) setPulled(across);
  }

  function letGo() {
    swipe.current = null;
    setPulled(0);
  }

  const swiping =
    slides.length > 1
      ? {
          onPointerDown: (event: React.PointerEvent) => {
            if (event.pointerType === "mouse" || !event.isPrimary) return letGo();
            swipe.current = { pointerId: event.pointerId, x: event.clientX, y: event.clientY };
          },
          onPointerMove: pull,
          onPointerUp: () => {
            if (Math.abs(pulled) >= SWIPE_PX) step(pulled < 0 ? 1 : -1);
            letGo();
          },
          onPointerCancel: letGo,
        }
      : undefined;

  return (
    <section
      className={cn("deck", className)}
      aria-label={label}
      aria-roledescription="carousel"
      data-from={cameFrom}
      {...swiping}
    >
      {slides.map((slide, index) => (
        // biome-ignore lint/a11y/useSemanticElements: a slide is a group, not a set of form fields.
        <div
          // biome-ignore lint/suspicious/noArrayIndexKey: the slides never change order.
          key={index}
          className="deck__slide"
          role="group"
          aria-roledescription="slide"
          aria-label={`${index + 1} of ${slides.length}`}
          hidden={index !== shown}
          style={index === shown && pulled ? { transform: `translateX(${pulled}px)` } : undefined}
        >
          {slide}
        </div>
      ))}
      {slides.length > 1 && (
        <div className="deck__nav night">
          <button
            type="button"
            className="iconbtn iconbtn--sm"
            aria-label="Previous"
            onClick={() => step(-1)}
          >
            <Icon name="chev-l" size="sm" />
          </button>
          <button
            type="button"
            className="iconbtn iconbtn--sm"
            aria-label="Next"
            onClick={() => step(1)}
          >
            <Icon name="chev-r" size="sm" />
          </button>
        </div>
      )}
    </section>
  );
}
