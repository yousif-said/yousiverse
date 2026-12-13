export type StepRunner = <Result>(name: string, work: () => Promise<Result>) => Promise<Result>;

export function inBatches<Item>(items: Item[], size: number): Item[][] {
  return Array.from({ length: Math.ceil(items.length / size) }, (_, index) =>
    items.slice(index * size, (index + 1) * size),
  );
}
