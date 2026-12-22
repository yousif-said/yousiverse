"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { searchPath, userSearchPath } from "@/lib/media";
import { typing } from "./typing";

export type Kind = "titles" | "creators" | "users";

const PATHS: Record<Kind, (query: string) => string> = {
  titles: (query) => searchPath(query),
  creators: (query) => searchPath(query, "creators"),
  users: userSearchPath,
};

type Props = {
  query: string;
  current: Kind;
  choices: { kind: Kind; label: React.ReactNode }[];
};

export function KindLinks({ query, current, choices }: Props) {
  const router = useRouter();
  return (
    <nav aria-label="Search for" className="seg">
      {choices.map(({ kind, label }) => (
        <Link
          key={kind}
          href={PATHS[kind](query)}
          aria-current={kind === current ? "true" : undefined}
          scroll={false}
          onClick={(event) => {
            // A press that opens another tab is left to the browser.
            if (event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return;
            // The box may hold more than the address does yet: search for what was typed.
            const typed = typing.take();
            if (typed === undefined || typed === query) return;
            event.preventDefault();
            router.push(PATHS[kind](typed), { scroll: false });
          }}
        >
          {label}
        </Link>
      ))}
    </nav>
  );
}
