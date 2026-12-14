import { Suspense } from "react";
import { type LinkChoice, LinkSegmented } from "@/components/ui/link-tabs";
import { searchPath, userSearchPath } from "@/lib/media";
import { CreatorCount } from "./search-results";

type Kind = "titles" | "creators" | "users";

export function KindChoice({ query, current }: { query: string; current: Kind }) {
  const choices: LinkChoice[] = [
    { href: searchPath(query), label: "Titles", current: current === "titles" },
    {
      href: searchPath(query, "creators"),
      label: (
        <>
          Creators
          <Suspense key={query}>
            <CreatorCount query={query} />
          </Suspense>
        </>
      ),
      current: current === "creators",
    },
    { href: userSearchPath(query), label: "Users", current: current === "users" },
  ];
  return <LinkSegmented label="Search for" choices={choices} />;
}
