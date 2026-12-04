"use client";

import { keepPreviousData, skipToken, useQuery } from "@tanstack/react-query";
import type { RouterOutputs } from "@yousiverse/api";
import { Input } from "@yousiverse/ui/components/input";
import { useId, useState } from "react";
import { YearMeta } from "@/components/media/title-card";
import { TitleRow } from "@/components/media/title-row";
import { problemFrom } from "@/components/together/problem";
import { Icon } from "@/components/ui/icon";
import { toast } from "@/components/ui/toast";
import { coveredTypes } from "@/lib/clubs";
import type { MediaType } from "@/lib/media";
import { titleKey } from "@/lib/titles";
import { useTRPC } from "@/trpc/client";
import { DEBOUNCE_MS, MIN_SEARCH_LENGTH, useSettled } from "./use-palette-groups";

export type FoundTitle = RouterOutputs["catalog"]["search"]["results"][number];

const RESULTS_SHOWN = 8;

type Props = {
  /** The kinds of title to look for. Left out or empty, every kind. */
  types?: MediaType[];
  label: string;
  placeholder: string;
  /** The titles already there, each as `titleKey` names it. */
  added: string[];
  /** Adds one result. If it throws, the person is told the title was not added. */
  onAdd: (title: FoundTitle) => Promise<void>;
};

/** A search box whose results can each be added to something: a list, a club's picks. */
export function AddBySearch({ types, label, placeholder, added, onAdd }: Props) {
  const trpc = useTRPC();
  const id = useId();
  const [typed, setTyped] = useState("");
  const [isAdding, setIsAdding] = useState(false);
  // What was added here shows as added at once, before the page behind brings it back.
  const [justAdded, setJustAdded] = useState<string[]>([]);
  const query = typed.trim();
  const settled = useSettled(query, DEBOUNCE_MS);
  const searching = query.length >= MIN_SEARCH_LENGTH && settled.length >= MIN_SEARCH_LENGTH;
  const search = useQuery(
    trpc.catalog.search.queryOptions(
      searching ? { query: settled, types: types?.length ? types : undefined } : skipToken,
      { placeholderData: keepPreviousData, trpc: { abortOnUnmount: true } },
    ),
  );
  const found = searching ? search.data : undefined;
  const isAdded = (title: FoundTitle) =>
    added.includes(titleKey(title)) || justAdded.includes(titleKey(title));

  async function add(title: FoundTitle) {
    setIsAdding(true);
    try {
      await onAdd(title);
      setJustAdded((keys) => [...keys, titleKey(title)]);
    } catch (error) {
      toast(
        problemFrom(
          error,
          `${title.title} could not be added. Check your connection and try again.`,
        ),
        { failed: true },
      );
    } finally {
      setIsAdding(false);
    }
  }

  return (
    <search className="field">
      <label htmlFor={id}>{label}</label>
      <Input
        id={id}
        type="search"
        autoComplete="off"
        spellCheck={false}
        maxLength={100}
        placeholder={placeholder}
        value={typed}
        aria-busy={searching && search.isFetching}
        onChange={(event) => setTyped(event.currentTarget.value)}
      />
      {searching && search.isError && (
        <p className="hint" role="status">
          Titles could not be searched right now. Try again in a minute.
        </p>
      )}
      {found && found.unavailable.length > 0 && (
        <p className="hint" role="status">
          {coveredTypes(found.unavailable)} could not be searched right now.
        </p>
      )}
      {found && found.results.length === 0 && found.unavailable.length === 0 && (
        <p className="hint" role="status">
          Nothing matches “{settled}”. Check the spelling, or try fewer words.
        </p>
      )}
      {found && found.results.length > 0 && (
        <ul className="rows" aria-label="Results">
          {found.results.slice(0, RESULTS_SHOWN).map((title) => (
            <li key={titleKey(title)}>
              <TitleRow
                className="row--art"
                title={title}
                sub={
                  <>
                    <YearMeta title={title} />
                    {title.authors?.[0] && <span>{title.authors[0]}</span>}
                  </>
                }
                end={
                  isAdded(title) ? (
                    <span className="chip">
                      <Icon name="check" size="sm" />
                      Added
                    </span>
                  ) : (
                    <button
                      type="button"
                      className="btn btn--sm btn--soft"
                      disabled={isAdding}
                      onClick={() => add(title)}
                    >
                      Add<span className="sr-only"> {title.title}</span>
                    </button>
                  )
                }
              />
            </li>
          ))}
        </ul>
      )}
    </search>
  );
}
