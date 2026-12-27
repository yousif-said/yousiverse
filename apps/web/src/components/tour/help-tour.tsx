"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { TOUR_STEPS } from "./steps";
import { returnToTour } from "./tour";
import { arrowKeys, TourStep } from "./tour-step";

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
        onTry={signedIn ? (step) => returnToTour(step) : undefined}
        finish={
          <Link className="btn btn--primary" href="/">
            {signedIn ? "Go to Home" : "Sign in to start"}
          </Link>
        }
      />
    </div>
  );
}
