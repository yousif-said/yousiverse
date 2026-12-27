import { cn } from "cn";
import type { CSSProperties } from "react";
import type { MediaType } from "@/lib/media";
import { ratioOf } from "@/lib/titles";

type BoneProps = {
  as?: "d1" | "d2" | "d3" | "lede" | "text" | "seg" | "thumb" | "panel" | "surface" | "round";
  width?: number | string;
  height?: number | string;
  className?: string;
  style?: CSSProperties;
};

export function Bone({ as, width, height, className, style }: BoneProps) {
  return (
    <div
      className={cn("skel", as && `skel--${as}`, className)}
      style={{ width, height, ...style }}
    />
  );
}

export const times = (count: number) => Array.from({ length: count }, (_, index) => index);

export function LoadingPage({ narrow, children }: { narrow?: boolean; children: React.ReactNode }) {
  return (
    <div className={cn("page", narrow && "page--narrow")} aria-busy="true">
      <span className="sr-only">Loading</span>
      {children}
    </div>
  );
}

export function HeaderBones({
  lede = true,
  actions,
}: {
  lede?: boolean;
  actions?: React.ReactNode;
}) {
  return (
    <header className="ph">
      <div className="ph__text">
        <Bone as="d2" />
        {lede && <Bone as="lede" />}
      </div>
      {actions && <div className="ph__actions">{actions}</div>}
    </header>
  );
}

export function TabsBones({ count = 5 }: { count?: number }) {
  return (
    <div className="tabs">
      {times(count).map((tab) => (
        <Bone key={tab} as="text" width={56 + (tab % 3) * 22} />
      ))}
    </div>
  );
}

export function PillBones({ count = 5 }: { count?: number }) {
  return (
    <div className="choose choose--media">
      {times(count).map((pill) => (
        <Bone key={pill} as="round" width={96 + (pill % 3) * 14} height={36} />
      ))}
    </div>
  );
}

export function HeadBones({ sub }: { sub?: boolean }) {
  return (
    <div className="sh">
      <div>
        <Bone as="d3" />
        {sub && <Bone as="text" width={260} className="mt-2" />}
      </div>
    </div>
  );
}

const MIXED: MediaType[] = ["movie", "tv", "book", "game", "movie", "book", "tv", "game"];

export function CardBones({ type }: { type: MediaType }) {
  return (
    <div className="card" style={{ "--ratio": ratioOf({ type }) } as CSSProperties}>
      <div className={`art art--${type} skel`} />
      <div className="card__body">
        <Bone as="text" width="78%" />
        <Bone as="text" width="46%" className="mt-2" />
      </div>
    </div>
  );
}

type CardsProps = { count?: number; type?: MediaType };

const cards = ({ count = 8, type }: CardsProps) =>
  times(count).map((card) => (
    <CardBones key={card} type={type ?? MIXED[card % MIXED.length] ?? "movie"} />
  ));

export function ShelfBones(props: CardsProps) {
  return <div className="shelf">{cards(props)}</div>;
}

export function WallBones(props: CardsProps) {
  return <div className="wall">{cards(props)}</div>;
}

export function RowBones({ className }: { className?: string }) {
  return (
    <div className={cn("row", className)}>
      <Bone as="thumb" />
      <div className="min-w-0">
        <Bone as="text" width="52%" />
        <Bone as="text" width="30%" className="mt-2" />
      </div>
      <Bone as="text" width={64} />
    </div>
  );
}

export function PanelBones({ height }: { height: number }) {
  return <Bone as="panel" height={height} />;
}

export function TilesBones({ count = 3 }: { count?: number }) {
  return (
    <div className="tiles" aria-busy="true">
      <span className="sr-only">Loading</span>
      {times(count).map((tile) => (
        <Bone key={tile} as="surface" height={220} />
      ))}
    </div>
  );
}
