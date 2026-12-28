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

/** Pressing the search box before choosing sends the eye, and the focus, to the choices. */
export function pointToKinds(event: React.MouseEvent<HTMLElement>) {
  const row = event.currentTarget.closest(".search-box, .pal")?.querySelector(".search-kinds");
  row?.querySelector("button")?.focus();
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  row?.animate(
    { transform: ["none", "translateX(8px)", "translateX(-6px)", "translateX(3px)", "none"] },
    { duration: 380, easing: "ease-out" },
  );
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
      className={cn("choose choose--media search-kinds", !chosen && "search-kinds--asking")}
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
