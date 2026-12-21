"use client";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@yousiverse/ui/components/dropdown-menu";
import Link from "next/link";
import { Icon } from "./icon";

type Choice = {
  value: string;
  label: string;
  href: string;
};

type Props = {
  choices: Choice[];
  chosen: string;
  label?: string;
};

export function SortMenu({ choices, chosen, label = "Sort" }: Props) {
  const current = choices.find((choice) => choice.value === chosen);
  return (
    <DropdownMenu>
      <DropdownMenuTrigger className="btn btn--soft btn--sm" aria-label={label}>
        <Icon name="sort" size="sm" />
        {current ? `Sort · ${current.label}` : "Sort"}
        <Icon name="chev-d" size="sm" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="menu--tall">
        {choices.map((choice) => (
          <DropdownMenuItem key={choice.value} asChild>
            <Link
              href={choice.href}
              scroll={false}
              aria-current={choice.value === chosen ? "true" : undefined}
            >
              {choice.label}
              {choice.value === chosen && <Icon name="check" size="sm" className="ml-auto" />}
            </Link>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
