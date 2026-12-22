"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { Icon } from "@/components/ui/icon";
import { type SearchView, searchPath } from "@/lib/media";
import { typing } from "./typing";

const DEBOUNCE_MS = 300;

type Props = {
  initialQuery: string;
  type?: SearchView;
  people?: boolean;
};

const peoplePath = (query: string) =>
  query ? `/people?q=${encodeURIComponent(query)}` : "/people";

export function SearchField({ initialQuery, type, people = false }: Props) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [value, setValue] = useState(initialQuery);
  const inputRef = useRef<HTMLInputElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => {
    setValue(initialQuery);
  }, [initialQuery]);

  useEffect(() => () => clearTimeout(timer.current), []);

  useEffect(() => {
    typing.set({ value, cancel: () => clearTimeout(timer.current) });
    return () => typing.set(undefined);
  }, [value]);

  function search(query: string, delay: number) {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      startTransition(() => {
        router.replace(people ? peoplePath(query.trim()) : searchPath(query.trim(), type));
      });
    }, delay);
  }

  return (
    <search>
      <form
        action={people ? "/people" : "/search"}
        onSubmit={(event) => {
          event.preventDefault();
          search(value, 0);
        }}
      >
        {type && <input type="hidden" name="type" value={type} />}
        <label htmlFor="search-q" className="sr-only">
          {people ? "Search for users" : "Search the catalog"}
        </label>
        <div className="pal__in searchbar">
          <Icon name="search" size="lg" />
          <input
            ref={inputRef}
            id="search-q"
            name="q"
            type="search"
            value={value}
            placeholder={
              people ? "Search users" : type === "creators" ? "Search creators" : "Search titles"
            }
            autoComplete="off"
            // biome-ignore lint/a11y/noAutofocus: the catalog's search page is for one thing, typing a search.
            autoFocus={!people || initialQuery !== ""}
            maxLength={people ? 50 : 100}
            aria-busy={isPending}
            onChange={(event) => {
              const next = event.currentTarget.value;
              setValue(next);
              search(next, DEBOUNCE_MS);
            }}
          />
          {value.length > 0 && (
            <button
              type="button"
              className="iconbtn iconbtn--sm"
              aria-label="Clear search"
              onClick={() => {
                setValue("");
                search("", 0);
                inputRef.current?.focus();
              }}
            >
              <Icon name="x" size="sm" />
            </button>
          )}
        </div>
      </form>
    </search>
  );
}
