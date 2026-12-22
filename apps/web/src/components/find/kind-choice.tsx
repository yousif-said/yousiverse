import { Suspense } from "react";
import { type Kind, KindLinks } from "./kind-links";
import { CreatorCount } from "./search-results";

export function KindChoice({ query, current }: { query: string; current: Kind }) {
  return (
    <KindLinks
      query={query}
      current={current}
      choices={[
        { kind: "titles", label: "Titles" },
        {
          kind: "creators",
          label: (
            <>
              Creators
              <Suspense key={query}>
                <CreatorCount query={query} />
              </Suspense>
            </>
          ),
        },
        { kind: "users", label: "Users" },
      ]}
    />
  );
}
