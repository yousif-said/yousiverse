"use client";

import { cn } from "cn";
import { Children, useState } from "react";
import { Icon } from "./icon";

type Props = {
  label: string;
  className?: string;
  children: React.ReactNode;
};

export function Deck({ label, className, children }: Props) {
  const slides = Children.toArray(children);
  const [chosen, setShown] = useState(0);
  // A slide can go while the deck is open (its title was finished, or filtered out).
  const shown = Math.min(chosen, slides.length - 1);
  const step = (by: number) => setShown((shown + by + slides.length) % slides.length);

  return (
    <section className={cn("deck", className)} aria-label={label} aria-roledescription="carousel">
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
          <span className="deck__count mono" aria-hidden="true">
            {shown + 1} / {slides.length}
          </span>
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
