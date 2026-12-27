type Order = { label: string; href: string; current: boolean };

/** What a `SortMenu` needs: the sorts on offer, and which way round when the sort is by rating. */
export function sortChoices<Sort extends string>(
  labels: Record<Sort, string>,
  sort: Sort | "lowest",
  hrefFor: (sort: Sort | "lowest") => string,
) {
  const byRating = sort === "rating" || sort === "lowest";
  const order = (value: "rating" | "lowest", label: string): Order => ({
    label,
    href: hrefFor(value as Sort | "lowest"),
    current: sort === value,
  });
  return {
    chosen: byRating ? "rating" : sort,
    choices: (Object.keys(labels) as Sort[]).map((value) => ({
      value,
      label: labels[value],
      href: hrefFor(value),
    })),
    orders: byRating
      ? ([order("rating", "Highest first"), order("lowest", "Lowest first")] as [Order, Order])
      : undefined,
  };
}

/** Compares two ratings for a sort, with whatever has no rating last either way round. */
export function byRating(sort: "rating" | "lowest", a: number | undefined, b: number | undefined) {
  if (a === undefined || b === undefined) return Number(a === undefined) - Number(b === undefined);
  return sort === "lowest" ? a - b : b - a;
}
