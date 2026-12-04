import Link from "next/link";

type Props = {
  /** How many are showing and how many there are, when the total is known. */
  of?: { shown: number; total: number };
} & ({ href: string; onClick?: never } | { onClick: () => void; href?: never });

/** The way to the next rows of a list that has more than are showing. */
export function ShowMore({ of, href, onClick }: Props) {
  const words = (
    <>
      Show more
      {of && (
        <span className="mono">
          {of.shown.toLocaleString("en-US")} of {of.total.toLocaleString("en-US")}
        </span>
      )}
    </>
  );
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
