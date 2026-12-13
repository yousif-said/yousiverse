"use client";

import { useState } from "react";

type Props = {
  /** Whether the words wait for the reader to ask: they have not finished what it is about. */
  kept: boolean;
  children: React.ReactNode;
};

/**
 * A review's words where its author marked it as giving the story away. Someone who has not
 * finished the title is shown a line saying so, and the words only once they ask.
 */
export function Spoiler({ kept, children }: Props) {
  const [shown, setShown] = useState(!kept);
  if (shown) return <>{children}</>;
  return (
    <span className="spoiler">
      Contains spoilers.{" "}
      <button type="button" className="link" onClick={() => setShown(true)}>
        Show spoilers
      </button>
    </span>
  );
}
