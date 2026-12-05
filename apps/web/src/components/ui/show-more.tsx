import Link from "next/link";

type Props = { href: string; onClick?: never } | { onClick: () => void; href?: never };

/** The way to the next rows of a list that has more than are showing. */
export function ShowMore({ href, onClick }: Props) {
  const words = "Show more";
  return (
    <div className="more">
      {href !== undefined ? (
        <Link className="btn btn--soft" href={href} scroll={false}>
          {words}
        </Link>
      ) : (
        <button type="button" className="btn btn--soft" onClick={onClick}>
          {words}
        </button>
      )}
    </div>
  );
}
