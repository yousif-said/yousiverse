import Link from "next/link";
import { TakeTourButton } from "@/components/tour/tour";
import { Icon } from "@/components/ui/icon";
import { greeting, type HomeSummary, longDay } from "@/lib/home";
import { Together } from "./together";

/**
 * Home for someone whose library is empty: the quickest ways to start, and the tour (which also
 * opens by itself the first time). What they already have from other people still shows below.
 */
export function FirstRun({ name, summary }: { name: string; summary: HomeSummary }) {
  const hasOthers =
    summary.activity.length > 0 || summary.cameThrough.length > 0 || summary.discussions.length > 0;

  return (
    <div className="page page--narrow">
      <header className="hello">
        <span className="label">{longDay(summary.today)}</span>
        <h1 className="d1">{greeting(name)}</h1>
        <p className="lede">
          Your library is empty, so this is where it starts. Add what you are watching, playing, and
          reading, and Home becomes the place to pick it all back up.
        </p>
        <div className="hello__actions">
          <Link className="btn btn--primary" href="/search">
            <Icon name="search" />
            Search the catalog
          </Link>
          <Link className="btn btn--soft" href="/import">
            <Icon name="import" />
            Import your history
          </Link>
          <TakeTourButton className="btn btn--ghost" />
        </div>
      </header>

      {hasOthers && <Together summary={summary} />}
    </div>
  );
}
