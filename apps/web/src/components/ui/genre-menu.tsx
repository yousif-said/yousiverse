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
  /** Each genre there is to choose, with the address that narrows the page to it. */
  choices: { name: string; href: string }[];
  /** The genre the page is narrowed to now, by name. */
  chosen?: string;
  /** The same page with no genre chosen. */
  anyHref: string;
};

/**
 * The genre filter: one button that opens a menu of links, because there are too many genres
 * for a row of tabs. Like every filter, each choice is an address of its own.
 */
export function GenreMenu({ choices, chosen, anyHref }: Props) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger className="btn btn--soft btn--sm" aria-label="Filter by genre">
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
