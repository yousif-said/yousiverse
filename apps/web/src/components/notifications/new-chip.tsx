"use client";

import { useState } from "react";

type Props = {
  isNew: boolean;
  count?: number;
};

/** Opening a tab marks what is on it as seen, so the mark stays as it was when the page was opened. */
export function NewChip({ isNew, count }: Props) {
  const [first] = useState({ isNew, count });
  if (!first.isNew) return null;
  return (
    <span className="chip">
      {first.count === undefined ? (
        "New"
      ) : (
        <>
          <span className="mono">{first.count}</span> new
        </>
      )}
    </span>
  );
}
