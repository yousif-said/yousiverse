import Link from "next/link";
import type { CSSProperties } from "react";
import { type LibraryStatus, statusLabel } from "@/lib/library";
import { mediaPath } from "@/lib/media";
import { ratioOf, type TitleArt } from "@/lib/titles";
import { Artwork } from "./artwork";
import { Medium } from "./medium";

type Props = {
  title: TitleArt;
  meta?: React.ReactNode;
  why?: React.ReactNode;
  status?: LibraryStatus | null;
  /** What sets this one apart from the titles around it, over its artwork. */
  tag?: string;
};

export function YearMeta({ title }: { title: TitleArt }) {
  return (
    <>
      <Medium type={title.type} label={false} />
      <span>{title.releaseYear ?? "TBA"}</span>
    </>
  );
}

export function TitleCard({ title, meta, why, status, tag }: Props) {
  const isShow = title.type === "tv";
  return (
    <article className="card" style={{ "--ratio": ratioOf(title) } as CSSProperties}>
      <div className="card__art">
        <Artwork title={title} status={status} decorative={!isShow} />
        {tag && <span className="card__tag">{tag}</span>}
      </div>
      <div className="card__body">
        {!isShow && (
          <Link
            className="card__title"
            href={mediaPath(title.type, title.providerId)}
            prefetch={false}
          >
            {title.title}
          </Link>
        )}
        <div className="card__meta">
          {meta ?? <YearMeta title={title} />}
          {status && !isShow && <span className="sr-only">{statusLabel(status, title.type)}</span>}
        </div>
        {why && <div className="card__why">{why}</div>}
      </div>
    </article>
  );
}

export function Shelf({ children }: { children: React.ReactNode }) {
  return (
    <div className="shelf-wrap">
      <div className="shelf">{children}</div>
    </div>
  );
}

export function Wall({ children }: { children: React.ReactNode }) {
  return <div className="wall">{children}</div>;
}
