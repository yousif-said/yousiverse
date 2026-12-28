"use client";

import { Dialog, DialogClose, DialogContent, DialogTitle } from "@yousiverse/ui/components/dialog";
import { cn } from "cn";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState, useSyncExternalStore } from "react";
import { flushSync } from "react-dom";
import type { PaletteLead } from "@/components/find/palette-items";
import { pointToKinds, SearchKinds } from "@/components/find/search-kinds";
import { usePaletteResults } from "@/components/find/use-palette-results";
import { Thumb } from "@/components/media/artwork";
import { Avatar } from "@/components/ui/avatar";
import { Icon } from "@/components/ui/icon";
import { isSearchView, type SearchView, searchPath, userSearchPath } from "@/lib/media";
import {
  CHOOSE_FIRST,
  SEARCH_PLACEHOLDERS,
  type SearchKind,
  searchingFor,
  USERS_BOX,
} from "@/lib/searching-for";

type Search = { typed: string; view: SearchView; scroll: number };

let isOpen = false;
let restored: Search | undefined;
let opener: Element | null = null;
const listeners = new Set<() => void>();

function setOpen(next: boolean) {
  if (next === isOpen) return;
  if (next) opener = document.activeElement;
  isOpen = next;
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

const KEPT = "yousiverseSearch";

/** A search is kept in its page's history entry, so going back from a result opens it again. */
function keep(search: Search | undefined) {
  window.history.replaceState({ ...window.history.state, [KEPT]: search }, "");
}

function keptIn(state: unknown): Search | undefined {
  const kept = (state as { [KEPT]?: Search } | null)?.[KEPT];
  return kept && isSearchView(kept.view) ? kept : undefined;
}

function reopen(state: unknown) {
  const kept = keptIn(state);
  if (kept) restored = kept;
  setOpen(kept !== undefined);
}

function changeOpen(next: boolean) {
  restored = undefined;
  if (!next && keptIn(window.history.state)) keep(undefined);
  setOpen(next);
}

function useReopening() {
  useEffect(() => {
    const [arrival] = performance.getEntriesByType("navigation");
    if ((arrival as PerformanceNavigationTiming | undefined)?.type === "back_forward") {
      reopen(window.history.state);
    }
    const onPopState = (event: PopStateEvent) => reopen(event.state);
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);
}

export function openPalette(): void {
  changeOpen(true);
}

const isField = (target: EventTarget | null) =>
  target instanceof HTMLElement &&
  (target.isContentEditable || target.matches("input, textarea, select"));

function useShortcuts() {
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        changeOpen(!isOpen);
        return;
      }
      const plainSlash = event.key === "/" && !event.metaKey && !event.ctrlKey && !event.altKey;
      const overlaid = document.querySelector('[role="dialog"], [role="menu"]');
      if (plainSlash && !isField(event.target) && !overlaid) {
        event.preventDefault();
        changeOpen(true);
      }
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, []);
}

const visualViewportOf = () => (typeof window === "undefined" ? null : window.visualViewport);

function subscribeToViewport(listener: () => void) {
  const viewport = visualViewportOf();
  viewport?.addEventListener("resize", listener);
  return () => viewport?.removeEventListener("resize", listener);
}

function useVisibleHeight(): number | null {
  return useSyncExternalStore(
    subscribeToViewport,
    () => Math.round(visualViewportOf()?.height ?? 0) || null,
    () => null,
  );
}

function Lead({ lead }: { lead: PaletteLead }) {
  if (lead.kind === "title") return <Thumb title={lead.title} link={false} />;
  return (
    <Avatar
      username={lead.name}
      name={lead.name}
      picture={lead.picture}
      title={lead.name}
      size={40}
    />
  );
}

const NONE = -1;

function Results({ fieldRef }: { fieldRef: React.RefObject<HTMLInputElement | null> }) {
  const router = useRouter();
  const id = useId();
  const listRef = useRef<HTMLDivElement>(null);
  const scrollTo = useRef(restored?.scroll ?? 0);
  const [typed, setTyped] = useState(restored?.typed ?? "");
  const [view, setView] = useState(() => restored?.view ?? searchingFor.get());
  const [selected, setSelected] = useState(NONE);
  const { items, note, pending } = usePaletteResults(typed, view);
  const query = typed.trim();
  const active = Math.min(selected, items.length - 1);
  const optionId = (position: number) => `${id}-option-${position}`;

  useEffect(() => {
    if (items.length === 0 || scrollTo.current === 0) return;
    listRef.current?.scrollTo({ top: scrollTo.current });
    scrollTo.current = 0;
  }, [items.length]);

  function choose(kind: SearchKind) {
    if (kind === "users") {
      setOpen(false);
      router.push(query ? userSearchPath(query) : `/people${USERS_BOX}`);
      return;
    }
    searchingFor.set(kind);
    // Rendered at once, so the box can take the focus inside the tap and a phone shows its keyboard.
    flushSync(() => {
      setView(kind);
      setSelected(NONE);
    });
    fieldRef.current?.focus();
  }

  function move(step: 1 | -1) {
    if (items.length === 0) return;
    const from = active === NONE && step === -1 ? 0 : active;
    const next = (from + step + items.length) % items.length;
    setSelected(next);
    listRef.current
      ?.querySelector(`#${CSS.escape(optionId(next))}`)
      ?.scrollIntoView({ block: "nearest" });
  }

  function leaveForResult() {
    if (view) keep({ typed, view, scroll: listRef.current?.scrollTop ?? 0 });
    setOpen(false);
  }

  function onKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.nativeEvent.isComposing) return;
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      move(event.key === "ArrowDown" ? 1 : -1);
    } else if (event.key === "Enter") {
      event.preventDefault();
      const item = items[active];
      if (item) {
        leaveForResult();
        router.push(item.href);
      } else if (query) {
        setOpen(false);
        router.push(searchPath(query, view));
      }
    }
  }

  return (
    <>
      <div className="pal__kinds">
        <div className={cn("pal__ask", view && "sr-only")} id={`${id}-ask`}>
          What are you searching for?
        </div>
        <SearchKinds chosen={view} onChoose={choose} labelledBy={`${id}-ask`} />
      </div>
      {/* biome-ignore lint/a11y/noStaticElementInteractions: a shortcut for the pointer; the keyboard reaches the choices themselves. */}
      {/* biome-ignore lint/a11y/useKeyWithClickEvents: as above. */}
      <div className="pal__in" onClick={view ? undefined : pointToKinds}>
        <Icon name={view ? "search" : "lock"} size="lg" />
        <label className="sr-only" htmlFor={`${id}-field`}>
          Search
        </label>
        <input
          ref={fieldRef}
          id={`${id}-field`}
          type="text"
          role="combobox"
          aria-expanded={items.length > 0}
          aria-controls={`${id}-list`}
          aria-autocomplete="list"
          aria-activedescendant={items[active] ? optionId(active) : undefined}
          placeholder={view ? SEARCH_PLACEHOLDERS[view] : CHOOSE_FIRST}
          disabled={!view}
          autoComplete="off"
          spellCheck={false}
          maxLength={100}
          value={typed}
          onChange={(event) => {
            setTyped(event.currentTarget.value);
            setSelected(NONE);
          }}
          onKeyDown={onKeyDown}
        />
        <DialogClose className="iconbtn iconbtn--sm" aria-label="Close">
          <Icon name="x" size="sm" />
        </DialogClose>
      </div>
      <div
        ref={listRef}
        className="pal__list"
        id={`${id}-list`}
        role="listbox"
        aria-label="Results"
        hidden={items.length === 0}
      >
        {items.map((item, position) => (
          <Link
            key={item.key}
            id={optionId(position)}
            href={item.href}
            prefetch={false}
            role="option"
            aria-selected={position === active}
            tabIndex={-1}
            className={cn("pal__item", position === active && "sel")}
            onClick={(event) => {
              if (event.metaKey || event.ctrlKey || event.shiftKey) return;
              leaveForResult();
            }}
            onPointerMove={() => setSelected(position)}
          >
            <Lead lead={item.lead} />
            <div className="min-w-0">
              <b>{item.name}</b>
              <span>{item.sub}</span>
            </div>
          </Link>
        ))}
      </div>
      {query && (note || items.length === 0) && (
        <p className="pal__note" role="status">
          {note ?? (pending ? "Searching…" : `Nothing matches “${query}”`)}
        </p>
      )}
      {view && items.length > 0 && (
        <Link
          className="pal__all"
          href={searchPath(query, view)}
          prefetch={false}
          onClick={() => setOpen(false)}
        >
          See all results
          <Icon name="arrow-r" size="sm" />
        </Link>
      )}
    </>
  );
}

export function CommandPalette() {
  const open = useSyncExternalStore(
    subscribe,
    () => isOpen,
    () => false,
  );
  useShortcuts();
  useReopening();
  const fieldRef = useRef<HTMLInputElement>(null);
  const room = useVisibleHeight();

  return (
    <Dialog open={open} onOpenChange={changeOpen}>
      <DialogContent
        className="pal"
        style={room ? ({ "--room": `${room}px` } as React.CSSProperties) : undefined}
        onOpenAutoFocus={(event) => {
          // With a kind already chosen this visit, the box is ready; otherwise the first choice is.
          if (!fieldRef.current || fieldRef.current.disabled) return;
          event.preventDefault();
          fieldRef.current.focus();
        }}
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          if (opener instanceof HTMLElement) opener.focus();
        }}
      >
        <DialogTitle className="sr-only">Search</DialogTitle>
        <Results fieldRef={fieldRef} />
      </DialogContent>
    </Dialog>
  );
}
