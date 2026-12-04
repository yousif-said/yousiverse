"use client";

import { createContext, useContext, useMemo, useState } from "react";

type Draft = {
  /** The rating set on the page's dial but not saved yet, in quarter points. */
  draft: number | null;
  setDraft: (value: number | null) => void;
};

const DraftContext = createContext<Draft>({ draft: null, setDraft: () => {} });

/**
 * Joins a page's rating dial to its review box, so one rating serves both: a review posted while
 * the needle is moved saves that rating with it.
 */
export function RatingDraft({ children }: { children: React.ReactNode }) {
  const [draft, setDraft] = useState<number | null>(null);
  const value = useMemo(() => ({ draft, setDraft }), [draft]);
  return <DraftContext value={value}>{children}</DraftContext>;
}

export const useRatingDraft = () => useContext(DraftContext);
