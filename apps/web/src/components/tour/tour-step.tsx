"use client";

import "@yousiverse/ui/help.css";
import Link from "next/link";
import type { KeyboardEvent } from "react";
import { Icon } from "@/components/ui/icon";
import { TOUR_STEPS } from "./steps";

const LAST = TOUR_STEPS.length - 1;

type StepProps = {
  index: number;
  onGo: (step: number) => void;
  onTry?: (step: number) => void;
  finish: React.ReactNode;
  nextRef?: React.Ref<HTMLButtonElement>;
};

export function TourStep({ index, onGo, onTry, finish, nextRef }: StepProps) {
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

export function arrowKeys(index: number, onGo: (step: number) => void) {
  return (event: KeyboardEvent) => {
    if (event.target instanceof HTMLInputElement) return;
    if (event.key === "ArrowRight" && index < LAST) onGo(index + 1);
    else if (event.key === "ArrowLeft" && index > 0) onGo(index - 1);
    else return;
    event.preventDefault();
  };
}
