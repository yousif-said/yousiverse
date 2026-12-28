"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore, useTransition } from "react";
import { flushSync } from "react-dom";
import { Icon } from "@/components/ui/icon";
import { searchPath, userSearchPath } from "@/lib/media";
import {
  CHOOSE_FIRST,
  SEARCH_PLACEHOLDERS,
  type SearchKind,
  searchingFor,
  USERS_BOX,
} from "@/lib/searching-for";
import { pointToKinds, SearchKinds } from "./search-kinds";

const DEBOUNCE_MS = 300;

const pathFor = (kind: SearchKind, query: string) =>
  kind === "users" ? userSearchPath(query) : searchPath(query, kind);

type Props = {
  initialQuery: string;
  /** What the address says is searched for; without it, what was last chosen this visit. */
  kind?: SearchKind;
};

export function SearchBox({ initialQuery, kind: asked }: Props) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [value, setValue] = useState(initialQuery);
  const [picked, setPicked] = useState<SearchKind>();
  const remembered = useSyncExternalStore(
    searchingFor.subscribe,
    searchingFor.get,
    () => undefined,
  );
  const kind = picked ?? asked ?? remembered;
  const inputRef = useRef<HTMLInputElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const people = asked === "users";

  useEffect(() => {
    // While someone types, the address is behind the box, not ahead of it.
    if (document.activeElement !== inputRef.current) setValue(initialQuery);
  }, [initialQuery]);
  // biome-ignore lint/correctness/useExhaustiveDependencies: the address saying something new is the signal.
  useEffect(() => setPicked(undefined), [asked]);
  useEffect(() => {
    if (asked && asked !== "users") searchingFor.set(asked);
  }, [asked]);
  useEffect(() => () => clearTimeout(timer.current), []);

  // Only an empty box is focused: coming back to results should leave the page where it was.
  const ready = kind !== undefined && !people;
  useEffect(() => {
    if (ready && !inputRef.current?.value) inputRef.current?.focus({ preventScroll: true });
  }, [ready]);
  useEffect(() => {
    if (people && window.location.hash === USERS_BOX) {
      inputRef.current?.focus({ preventScroll: true });
    }
  }, [people]);

  function search(query: string, delay: number, to = kind) {
    clearTimeout(timer.current);
    if (!to) return;
    timer.current = setTimeout(() => {
      startTransition(() => router.replace(pathFor(to, query.trim()), { scroll: false }));
    }, delay);
  }

  function choose(next: SearchKind) {
    clearTimeout(timer.current);
    const query = value.trim();
    if (next === "users") {
      router.push(query ? userSearchPath(query) : `/people${USERS_BOX}`);
      return;
    }
    // Rendered at once, so the box can take the focus inside the tap and a phone shows its keyboard.
    flushSync(() => setPicked(next));
    if (!query) inputRef.current?.focus();
    searchingFor.set(next);
    startTransition(() => {
      if (query) router.push(searchPath(query, next), { scroll: false });
      else router.replace(searchPath("", next), { scroll: false });
    });
  }

  return (
    <search className="search-box">
      {(!people || initialQuery) && (
        <SearchKinds
          chosen={kind}
          onChoose={choose}
          labelledBy={people || initialQuery ? undefined : "search-for"}
        />
      )}
      <form
        action={people ? "/people" : "/search"}
        onSubmit={(event) => {
          event.preventDefault();
          search(value, 0);
        }}
      >
        {kind && !people && <input type="hidden" name="type" value={kind} />}
        <label htmlFor="search-q" className="sr-only">
          {kind ? SEARCH_PLACEHOLDERS[kind] : "Search"}
        </label>
        {/* biome-ignore lint/a11y/noStaticElementInteractions: a shortcut for the pointer; the keyboard reaches the choices themselves. */}
        {/* biome-ignore lint/a11y/useKeyWithClickEvents: as above. */}
        <div className="pal__in searchbar" onClick={kind ? undefined : pointToKinds}>
          <Icon name={kind ? "search" : "lock"} size="lg" />
          <input
            ref={inputRef}
            id="search-q"
            name="q"
            type="search"
            value={value}
            disabled={!kind}
            placeholder={kind ? SEARCH_PLACEHOLDERS[kind] : CHOOSE_FIRST}
            autoComplete="off"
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
