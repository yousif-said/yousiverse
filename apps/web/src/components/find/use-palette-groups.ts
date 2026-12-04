"use client";

import { keepPreviousData, skipToken, useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { usToday } from "@/lib/days";
import { useTRPC } from "@/trpc/client";
import { type PaletteGroup, paletteGroups } from "./palette-items";

/** Titles are searched from this many characters on. */
export const MIN_SEARCH_LENGTH = 2;
export const DEBOUNCE_MS = 300;

/** The value as it was once it had stopped changing for a moment. */
export function useSettled<Value>(value: Value, delayMs: number): Value {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(value), delayMs);
    return () => clearTimeout(timer);
  }, [value, delayMs]);
  return settled;
}

/**
 * What the palette lists for the text typed so far. Titles, people, lists, and clubs are asked
 * of the API once typing pauses; youniverses are matched by name as each letter is typed.
 */
export function usePaletteGroups(typed: string): PaletteGroup[] {
  const trpc = useTRPC();
  const query = typed.trim();
  const settled = useSettled(query, DEBOUNCE_MS);
  const searching = query.length >= MIN_SEARCH_LENGTH && settled.length >= MIN_SEARCH_LENGTH;
  // Results of the last search stay up while the next one loads, and a search nobody is
  // waiting for any more is cancelled.
  const whileTyping = { placeholderData: keepPreviousData, trpc: { abortOnUnmount: true } };

  const asked = searching ? { query: settled } : skipToken;
  const titles = useQuery(trpc.catalog.search.queryOptions(asked, whileTyping));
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

  return paletteGroups(
    query,
    {
      // What a search found is only shown for a search: not once the text is cleared or cut short.
      titles: searching ? titles.data : undefined,
      titlesFailed: searching && titles.isError,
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
}
