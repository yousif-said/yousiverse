"use client";

import { Children, useState } from "react";
import { ShowMore } from "@/components/ui/show-more";

const SHOWN_AT_FIRST = 6;
const STEP = 12;

export function SeasonRows({ children }: { children: React.ReactNode }) {
  const [shown, setShown] = useState(SHOWN_AT_FIRST);
  const rows = Children.toArray(children);
  return (
    <>
      <ol className="season-rows">{rows.slice(0, shown)}</ol>
      {rows.length > shown && <ShowMore onClick={() => setShown(shown + STEP)} />}
    </>
  );
}
