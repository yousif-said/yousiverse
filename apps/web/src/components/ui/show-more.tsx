import Link from "next/link";
import { ShowMoreWords } from "./show-more-words";

type Props =
  | { href: string; onClick?: never; loading?: never }
  | { onClick: () => void; loading?: boolean; href?: never };

export function ShowMore({ href, onClick, loading = false }: Props) {
  const words = "Show more";
  return (
    <div className="more">
      {href !== undefined ? (
        <Link className="btn btn--soft" href={href} scroll={false}>
          <ShowMoreWords />
        </Link>
      ) : (
        <button
          type="button"
          className="btn btn--soft"
          onClick={onClick}
          disabled={loading}
          aria-busy={loading}
        >
          {loading ? "Loading…" : words}
        </button>
      )}
    </div>
  );
}
