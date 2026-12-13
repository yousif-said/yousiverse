import type { UniverseLink } from "@/lib/links";

export type Box = {
  left: number;
  right: number;
  top: number;
  x: number;
  y: number;

  bottom: number;
};

export type Edge = { key: string; d: string; className?: string };

const GAP = 6;

const CLASSES: Record<UniverseLink["kind"], string | undefined> = {
  sequel_of: undefined,
  adaptation_of: "adapt",
  same_franchise: "same",
};

export function edgePaths(links: UniverseLink[], boxOf: (mediaId: string) => Box | null): Edge[] {
  const joins = links.flatMap((link) => {
    const [a, b] = [boxOf(link.fromMediaId), boxOf(link.toMediaId)];
    if (!a || !b) return [];
    return { link, a, b, level: a.top < b.bottom && b.top < a.bottom };
  });
  const drops = joins.filter((join) => !join.level);

  return joins.map(({ link, a, b, level }) => {
    const key = `${link.fromMediaId}-${link.toMediaId}`;
    const className = CLASSES[link.kind];
    if (level) {
      const [left, right] = a.x < b.x ? [a, b] : [b, a];
      const d = `M${left.right + GAP} ${left.y} L${right.left - GAP} ${right.y}`;
      return { key, className, d };
    }
    const [upper, lower] = a.y < b.y ? [a, b] : [b, a];
    const [y1, y2] = [upper.bottom + GAP, lower.top - GAP];

    const turn = drops.findIndex((drop) => drop.link === link) + 1;
    const middle = y1 + ((y2 - y1) * turn) / (drops.length + 1);
    const d = `M${upper.x} ${y1} C${upper.x} ${middle}, ${lower.x} ${middle}, ${lower.x} ${y2}`;
    return { key, className, d };
  });
}
