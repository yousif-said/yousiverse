"use client";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@yousiverse/ui/components/dropdown-menu";
import Link from "next/link";
import { Icon } from "./icon";

type Choice = {
  value: string;
  label: string;
  href: string;
};

type Order = { label: string; href: string; current: boolean };

type Props = {
  choices: Choice[];
  chosen: string;
  /** The two ways round the chosen sort can go, such as "Highest first" and "Lowest first". */
  orders?: [Order, Order];
};

function Item({ label, href, current }: Order) {
  return (
    <DropdownMenuItem asChild>
      <Link href={href} scroll={false} aria-current={current ? "true" : undefined}>
        {label}
        {current && <Icon name="check" size="sm" className="ml-auto" />}
      </Link>
    </DropdownMenuItem>
  );
}

export function SortMenu({ choices, chosen, orders }: Props) {
  const current = choices.find((choice) => choice.value === chosen);
  const [usual, reversed] = orders ?? [];
  const order = reversed?.current ? reversed.label : undefined;
  const words = [current?.label, order].filter(Boolean).join(", ");
  return (
    <DropdownMenu>
      <DropdownMenuTrigger className="btn btn--soft btn--sm">
        <Icon name="sort" size="sm" />
        {words ? `Sort · ${words}` : "Sort"}
        <Icon name="chev-d" size="sm" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="menu--tall">
        {choices.map(({ value, ...choice }) => (
          <Item key={value} {...choice} current={value === chosen} />
        ))}
        {usual && reversed && (
          <>
            <DropdownMenuSeparator />
            <Item {...usual} />
            <Item {...reversed} />
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
