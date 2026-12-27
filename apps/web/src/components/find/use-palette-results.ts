"use client";

import { keepPreviousData, useQueries } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { isMediaType, type MediaType, type SearchView } from "@/lib/media";
import { ALONE, useTRPC } from "@/trpc/client";
import {
  missingNote,
  type PaletteItem,
  paletteItems,
  type TitlesFound,
  titlesTogether,
} from "./palette-items";

export const MIN_SEARCH_LENGTH = 2;
export const DEBOUNCE_MS = 300;

export function useSettled<Value>(value: Value, delayMs: number): Value {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(value), delayMs);
    return () => clearTimeout(timer);
  }, [value, delayMs]);
  return settled;
}

const TITLE_SOURCES: MediaType[][] = [["movie", "tv"], ["game"], ["book"]];
const CREATOR_SOURCES: MediaType[][] = [["movie", "tv"], ["book"]];

function sourcesFor(view: SearchView | undefined): MediaType[][] {
  if (!view) return [];
  if (view === "creators") return CREATOR_SOURCES;
  return isMediaType(view) ? [[view]] : TITLE_SOURCES;
}

type Results = { items: PaletteItem[]; note: string | undefined; pending: boolean };

export function usePaletteResults(typed: string, view: SearchView | undefined): Results {
  const trpc = useTRPC();
  const query = typed.trim();
  const settled = useSettled(query, DEBOUNCE_MS);
  const searching = query.length >= MIN_SEARCH_LENGTH && settled.length >= MIN_SEARCH_LENGTH;
  const sources = searching ? sourcesFor(view) : [];
  const answers = useQueries({
    queries: sources.map((types) =>
      trpc.catalog.search.queryOptions(
        { query: settled, types },
        { placeholderData: keepPreviousData, trpc: { abortOnUnmount: true, context: ALONE } },
      ),
    ),
  });

  const answered = answers.some((answer) => answer.isSuccess && !answer.isPlaceholderData);
  const found = titlesTogether(
    answers.flatMap((answer, index): TitlesFound[] => {
      if (answer.isError) return [{ results: [], unavailable: sources[index] ?? [] }];
      return answer.data && !(answered && answer.isPlaceholderData) ? [answer.data] : [];
    }),
  );
  return {
    items: view ? paletteItems(view, found) : [],
    note: missingNote(found.unavailable),
    pending:
      query.length >= MIN_SEARCH_LENGTH &&
      (query !== settled || answers.some((answer) => answer.isFetching)),
  };
}
