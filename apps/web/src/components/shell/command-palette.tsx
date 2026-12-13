"use client";

import { Dialog, DialogContent, DialogTitle } from "@yousiverse/ui/components/dialog";
import { cn } from "cn";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState, useSyncExternalStore } from "react";
import type { PaletteItem, PaletteLead } from "@/components/find/palette-items";
import { usePaletteGroups } from "@/components/find/use-palette-groups";
import { Thumb } from "@/components/media/artwork";
import { Avatar } from "@/components/ui/avatar";
import { Icon } from "@/components/ui/icon";
import { searchPath, userSearchPath } from "@/lib/media";

let isOpen = false;
/** What had focus when the palette opened, so focus can go back there when it closes. */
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

/** Opens search from anywhere: the sidebar's button, the mobile bar, or a shortcut. */
export function openPalette(): void {
  setOpen(true);
}

const isField = (target: EventTarget | null) =>
  target instanceof HTMLElement &&
  (target.isContentEditable || target.matches("input, textarea, select"));

/** ⌘K or Ctrl+K anywhere opens or closes search; "/" opens it unless something is being typed. */
function useShortcuts() {
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setOpen(!isOpen);
        return;
      }
      const plainSlash = event.key === "/" && !event.metaKey && !event.ctrlKey && !event.altKey;
      // A slash typed over an open dialog or menu belongs to it.
      const overlaid = document.querySelector('[role="dialog"], [role="menu"]');
      if (plainSlash && !isField(event.target) && !overlaid) {
        event.preventDefault();
        setOpen(true);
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

/**
 * How much of the window can be seen, in pixels: less than the window while a phone's keyboard
 * is up, which no CSS unit accounts for. The palette keeps inside it, so its rows scroll above
 * the keyboard instead of under it.
 */
function useVisibleHeight(): number | null {
  return useSyncExternalStore(
    subscribeToViewport,
    () => Math.round(visualViewportOf()?.height ?? 0) || null,
    () => null,
  );
}

function Lead({ lead }: { lead: PaletteLead }) {
  switch (lead.kind) {
    case "title":
      return <Thumb title={lead.title} link={false} />;
    case "person":
      return (
        <Avatar
          username={lead.username}
          name={lead.name}
          picture={lead.picture}
          title={lead.name}
          size={34}
        />
      );
    case "icon":
      return (
        <span className="pal__ico">
          <Icon name={lead.icon} />
        </span>
      );
  }
}

type ResultsProps = { onClose: () => void };

/** No row is selected until an arrow key or the pointer chooses one. */
const NONE = -1;

/**
 * The palette's field and its results, as a combobox: focus stays in the field while the arrow
 * keys move through the list, and pointing at a row selects it. Enter opens the selected row;
 * with none selected it takes the text to the search page, as Enter in a search box does.
 */
function Results({ onClose }: ResultsProps) {
  const router = useRouter();
  const id = useId();
  const listRef = useRef<HTMLDivElement>(null);
  const [typed, setTyped] = useState("");
  const [selected, setSelected] = useState(NONE);
  const { groups, pending } = usePaletteGroups(typed);
  const query = typed.trim();
  const items = groups.flatMap((group) => group.items);
  const active = Math.min(selected, items.length - 1);
  const positionOf = new Map(items.map((item, position) => [item.key, position]));
  const optionId = (position: number) => `${id}-option-${position}`;

  function move(step: 1 | -1) {
    if (items.length === 0) return;
    const from = active === NONE && step === -1 ? 0 : active;
    const next = (from + step + items.length) % items.length;
    setSelected(next);
    listRef.current
      ?.querySelector(`#${CSS.escape(optionId(next))}`)
      ?.scrollIntoView({ block: "nearest" });
  }

  function open(href: string) {
    onClose();
    router.push(href);
  }

  function onKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.nativeEvent.isComposing) return;
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      move(event.key === "ArrowDown" ? 1 : -1);
    } else if (event.key === "Enter") {
      event.preventDefault();
      const item: PaletteItem | undefined = items[active];
      if (item) open(item.href);
      else if (query) open(searchPath(query));
    }
  }

  return (
    <>
      <div className="pal__in">
        <Icon name="search" size="lg" />
        <label className="sr-only" htmlFor={`${id}-field`}>
          Search
        </label>
        <input
          id={`${id}-field`}
          type="text"
          role="combobox"
          aria-expanded="true"
          aria-controls={`${id}-list`}
          aria-autocomplete="list"
          aria-activedescendant={items[active] ? optionId(active) : undefined}
          placeholder="Search titles, creators, and users"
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
        <span className="kbd" aria-hidden="true">
          esc
        </span>
      </div>
      {query && (
        <nav className="pal__scope" aria-label={`Search for “${query}”`}>
          <span>See all</span>
          <div className="seg seg--sm">
            <Link href={searchPath(query)} prefetch={false} onClick={onClose}>
              Titles
            </Link>
            <Link href={searchPath(query, "creators")} prefetch={false} onClick={onClose}>
              Creators
            </Link>
            <Link href={userSearchPath(query)} prefetch={false} onClick={onClose}>
              Users
            </Link>
          </div>
        </nav>
      )}
      <div
        ref={listRef}
        className="pal__list"
        id={`${id}-list`}
        role="listbox"
        aria-label="Results"
      >
        {groups.map((group, groupIndex) => {
          const labelId = `${id}-group-${groupIndex}`;
          return (
            // biome-ignore lint/a11y/useSemanticElements: a group of options in a listbox, not a form's fieldset.
            <div key={group.label} role="group" aria-labelledby={labelId}>
              <div className="label pal__group" id={labelId}>
                {group.label}
              </div>
              {group.note && <p className="pal__note">{group.note}</p>}
              {group.items.map((item) => {
                const position = positionOf.get(item.key) ?? 0;
                return (
                  <Link
                    key={item.key}
                    id={optionId(position)}
                    href={item.href}
                    // Results change with every search; loading each one ahead would open
                    // titles nobody asked for.
                    prefetch={false}
                    role="option"
                    aria-selected={position === active}
                    tabIndex={-1}
                    className={cn("pal__item", position === active && "sel")}
                    onClick={onClose}
                    onPointerMove={() => setSelected(position)}
                  >
                    <Lead lead={item.lead} />
                    <div className="min-w-0">
                      <b>{item.name}</b>
                      <span>{item.sub}</span>
                    </div>
                    <span className="kbd" aria-hidden="true">
                      ↵
                    </span>
                  </Link>
                );
              })}
            </div>
          );
        })}
        {query && groups.length === 0 && (
          <p className="pal__note" role="status">
            {pending ? "Searching…" : `Nothing matches “${query}”.`}
          </p>
        )}
      </div>
      <div className="pal__foot" aria-hidden="true">
        <span>
          <span className="kbd">↑</span>
          <span className="kbd">↓</span> move
        </span>
        <span>
          <span className="kbd">↵</span> {active === NONE && query ? "all results" : "open"}
        </span>
        <span>
          <span className="kbd">esc</span> close
        </span>
      </div>
    </>
  );
}

/**
 * Search from anywhere: titles, the creators who made them, users, lists, clubs, and
 * youniverses. Rendered once, by the app shell.
 */
export function CommandPalette() {
  const open = useSyncExternalStore(
    subscribe,
    () => isOpen,
    () => false,
  );
  useShortcuts();
  const room = useVisibleHeight();

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent
        className="pal"
        style={room ? ({ "--room": `${room}px` } as React.CSSProperties) : undefined}
        onCloseAutoFocus={(event) => {
          // There is no trigger for the dialog to return to: it opens from several places.
          event.preventDefault();
          if (opener instanceof HTMLElement) opener.focus();
        }}
      >
        <DialogTitle className="sr-only">Search</DialogTitle>
        <Results onClose={() => setOpen(false)} />
      </DialogContent>
    </Dialog>
  );
}
