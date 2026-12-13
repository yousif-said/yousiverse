"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useTransition } from "react";
import { Icon } from "@/components/ui/icon";
import { type SearchView, searchPath } from "@/lib/media";

const DEBOUNCE_MS = 300;

type Props = {
  initialQuery: string;
  type?: SearchView;
  /** Search for people, at `/people`, instead of titles. The two are never mixed. */
  people?: boolean;
};

const peoplePath = (query: string) =>
  query ? `/people?q=${encodeURIComponent(query)}` : "/people";

/** Searches as you type by keeping the query in the address; submits as a plain form without JS. */
export function SearchField({ initialQuery, type, people = false }: Props) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => () => clearTimeout(timer.current), []);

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
          search(String(new FormData(event.currentTarget).get("q") ?? ""), 0);
        }}
      >
        {type && <input type="hidden" name="type" value={type} />}
        <label htmlFor="search-q" className="sr-only">
          {people ? "Search for users" : "Search the catalog"}
        </label>
        <div className="pal__in searchbar">
          <Icon name="search" size="lg" />
          <input
            id="search-q"
            name="q"
            type="search"
            defaultValue={initialQuery}
            placeholder={
              people ? "Search users" : type === "creators" ? "Search creators" : "Search titles"
            }
            autoComplete="off"
            // biome-ignore lint/a11y/noAutofocus: the catalog's search page is for one thing, typing a search.
            autoFocus={!people || initialQuery !== ""}
            maxLength={people ? 50 : 100}
            aria-busy={isPending}
            onChange={(event) => search(event.currentTarget.value, DEBOUNCE_MS)}
          />
        </div>
      </form>
    </search>
  );
}
