import Link from "next/link";
import { Icon } from "./icon";

type Props = {
  label: string;
  page: number;
  more: boolean;
  hrefFor: (page: number) => string;
};

export function Pager({ label, page, more, hrefFor }: Props) {
  if (page === 1 && !more) return null;
  return (
    <nav className="pager" aria-label={`${label}, more pages`}>
      {page > 1 && (
        <Link className="btn btn--soft btn--sm" href={hrefFor(page - 1)} rel="prev">
          <Icon name="chev-l" size="sm" />
          Previous
        </Link>
      )}
      <span className="mono">Page {page}</span>
      {more && (
        <Link className="btn btn--soft btn--sm" href={hrefFor(page + 1)} rel="next">
          Next
          <Icon name="chev-r" size="sm" />
        </Link>
      )}
    </nav>
  );
}

export function pageFrom(value: string | string[] | undefined, most: number): number {
  const asked = Number(value);
  return Number.isInteger(asked) && asked > 1 ? Math.min(asked, most) : 1;
}
