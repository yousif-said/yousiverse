"use client";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@yousiverse/ui/components/dropdown-menu";
import Link from "next/link";
import { Icon } from "./icon";

type Props = {
  choices: { name: string; href: string }[];
  chosen?: string;
  anyHref: string;
};

export function GenreMenu({ choices, chosen, anyHref }: Props) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        className="btn btn--soft btn--sm"
        aria-label={`Genre: ${chosen ?? "Any genre"}`}
      >
        <Icon name="tag" />
        {chosen ?? "Genre"}
        <Icon name="chev-d" size="sm" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="menu--tall">
        <DropdownMenuItem asChild>
          <Link href={anyHref} scroll={false} aria-current={chosen ? undefined : "true"}>
            Any genre
            {!chosen && <Icon name="check" size="sm" className="ml-auto" />}
          </Link>
        </DropdownMenuItem>
        {choices.map(({ name, href }) => (
          <DropdownMenuItem key={name} asChild>
            <Link href={href} scroll={false} aria-current={name === chosen ? "true" : undefined}>
              {name}
              {name === chosen && <Icon name="check" size="sm" className="ml-auto" />}
            </Link>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
