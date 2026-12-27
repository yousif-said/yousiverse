"use client";

import { ERAS, type Era } from "@yousiverse/api/words";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@yousiverse/ui/components/dropdown-menu";
import Link from "next/link";
import type { EraHrefs } from "@/lib/eras";
import { Icon } from "./icon";

type Props = {
  chosen: Era | undefined;
  hrefs: EraHrefs;
};

export function EraFilter({ chosen, hrefs }: Props) {
  const current = ERAS.find((era) => era.slug === chosen);
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        className="btn btn--soft btn--sm"
        aria-label={`Released: ${current?.label ?? "Any time"}`}
      >
        <Icon name="calendar" size="sm" />
        {current?.label ?? "Released"}
        <Icon name="chev-d" size="sm" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start">
        <DropdownMenuItem asChild>
          <Link href={hrefs.any} scroll={false} aria-current={current ? undefined : "true"}>
            Any time
            {!current && <Icon name="check" size="sm" className="ml-auto" />}
          </Link>
        </DropdownMenuItem>
        {ERAS.map(({ slug, label }) => (
          <DropdownMenuItem key={slug} asChild>
            <Link
              href={hrefs[slug]}
              scroll={false}
              aria-current={slug === chosen ? "true" : undefined}
            >
              {label}
              {slug === chosen && <Icon name="check" size="sm" className="ml-auto" />}
            </Link>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
