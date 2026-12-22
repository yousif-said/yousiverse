import { ERAS, type Era } from "@yousiverse/api/words";

export type EraHrefs = Record<Era | "any", string>;

export function eraHrefs(hrefFor: (era: Era | undefined) => string): EraHrefs {
  return {
    any: hrefFor(undefined),
    ...(Object.fromEntries(ERAS.map(({ slug }) => [slug, hrefFor(slug)])) as Record<Era, string>),
  };
}
