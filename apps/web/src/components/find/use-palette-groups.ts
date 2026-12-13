"use client";

import { keepPreviousData, skipToken, useQueries, useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { usToday } from "@/lib/days";
import type { MediaType } from "@/lib/media";
import { ALONE, useTRPC } from "@/trpc/client";
import {
  type PaletteGroup,
  paletteGroups,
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

export function usePaletteGroups(typed: string): { groups: PaletteGroup[]; pending: boolean } {
  const trpc = useTRPC();
  const query = typed.trim();
  const settled = useSettled(query, DEBOUNCE_MS);
  const searching = query.length >= MIN_SEARCH_LENGTH && settled.length >= MIN_SEARCH_LENGTH;

  const whileTyping = { placeholderData: keepPreviousData, trpc: { abortOnUnmount: true } };

  const asked = searching ? { query: settled } : skipToken;
  const titleSources = useQueries({
    queries: (searching ? TITLE_SOURCES : []).map((types) =>
      trpc.catalog.search.queryOptions(
        { query: settled, types },
        { placeholderData: keepPreviousData, trpc: { abortOnUnmount: true, context: ALONE } },
      ),
    ),
  });
  const people = useQuery(
    trpc.profiles.search.queryOptions(
      searching ? { query: settled.slice(0, 50) } : skipToken,
      whileTyping,
    ),
  );
  const foundLists = useQuery(trpc.lists.search.queryOptions(asked, whileTyping));
  const foundClubs = useQuery(trpc.clubs.search.queryOptions(asked, whileTyping));
  const universes = useQuery(trpc.links.universes.queryOptions(query ? undefined : skipToken));
  const lists = useQuery(trpc.lists.mine.queryOptions(query ? skipToken : undefined));
  const clubs = useQuery(trpc.clubs.mine.queryOptions(query ? skipToken : undefined));
  const underWay = useQuery(
    trpc.library.list.queryOptions(query ? skipToken : { status: "in_progress" }),
  );

  const answered = titleSources.some((source) => source.isSuccess && !source.isPlaceholderData);
  const titles = titleSources.flatMap((source, index): TitlesFound[] => {
    if (source.isError) return [{ results: [], unavailable: TITLE_SOURCES[index] ?? [] }];
    return source.data && !(answered && source.isPlaceholderData) ? [source.data] : [];
  });

  const groups = paletteGroups(
    query,
    {
      titles: searching ? titlesTogether(titles) : undefined,
      people: searching ? people.data : undefined,
      foundLists: searching ? foundLists.data : undefined,
      foundClubs: searching ? foundClubs.data : undefined,
      universes: universes.data,
      lists: lists.data,
      clubs: clubs.data,
      underWay: underWay.data?.entries,
    },
    usToday(),
  );
  const waiting = [...titleSources, people, foundLists, foundClubs].some(
    (source) => source.isFetching,
  );
  return {
    groups,
    pending: query.length >= MIN_SEARCH_LENGTH && (query !== settled || waiting),
  };
}
