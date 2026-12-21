import Link from "next/link";
import { Icon } from "@/components/ui/icon";

export function EmptyLibrary() {
  return (
    <div className="empty">
      <h2 className="d3">Your library is empty</h2>
      <div className="notice__actions">
        <Link className="btn btn--primary" href="/search">
          <Icon name="search" />
          Search for a title
        </Link>
        <Link className="btn btn--soft" href="/import">
          <Icon name="import" />
          Import your history
        </Link>
      </div>
    </div>
  );
}

export function NothingMatches({ everythingHref }: { everythingHref: string }) {
  return (
    <div className="empty">
      <p>Nothing matches these filters</p>
      <Link className="btn btn--soft btn--sm" href={everythingHref}>
        Show everything
      </Link>
    </div>
  );
}
