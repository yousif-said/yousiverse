"use client";

import { cn } from "cn";
import { useEffect, useRef } from "react";
import { Icon } from "@/components/ui/icon";
import { SEARCH_KINDS, type SearchKind } from "@/lib/searching-for";

type Props = {
  chosen: SearchKind | undefined;
  onChoose: (kind: SearchKind) => void;
  labelledBy?: string;
};

function moveFocus(event: React.KeyboardEvent<HTMLFieldSetElement>) {
  if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
  const kinds = [...event.currentTarget.querySelectorAll("button")];
  const from = kinds.indexOf(event.target as HTMLButtonElement);
  if (from < 0) return;
  event.preventDefault();
  const step = event.key === "ArrowRight" ? 1 : -1;
  kinds[(from + step + kinds.length) % kinds.length]?.focus();
}

export function SearchKinds({ chosen, onChoose, labelledBy }: Props) {
  const rowRef = useRef<HTMLFieldSetElement>(null);

  // On a phone the choices are one line that scrolls sideways: keep the chosen one in sight.
  // biome-ignore lint/correctness/useExhaustiveDependencies: a new choice is the signal.
  useEffect(() => {
    const row = rowRef.current;
    const one = row?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (row && one) row.scrollLeft = one.offsetLeft - (row.clientWidth - one.offsetWidth) / 2;
  }, [chosen]);

  return (
    <fieldset
      ref={rowRef}
      className={cn("choose search-kinds", chosen && "search-kinds--chosen")}
      aria-label={labelledBy ? undefined : "What are you searching for?"}
      aria-labelledby={labelledBy}
      onKeyDown={moveFocus}
    >
      {SEARCH_KINDS.map(({ kind, label, icon }) => (
        <button
          key={kind}
          type="button"
          className="choose__one choose__one--type"
          aria-pressed={kind === chosen}
          onClick={() => onChoose(kind)}
        >
          {icon && <Icon name={icon} size="sm" className={`c-${kind}`} />}
          {label}
        </button>
      ))}
    </fieldset>
  );
}
