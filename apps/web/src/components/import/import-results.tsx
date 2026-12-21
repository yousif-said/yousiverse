import type { RouterOutputs } from "@yousiverse/api";
import Link from "next/link";
import { Icon } from "@/components/ui/icon";
import { SectionHead } from "@/components/ui/section-head";
import { pluralize } from "@/lib/format";
import { unmatchedCount } from "@/lib/imports";
import { searchPath } from "@/lib/media";

type Props = { job: RouterOutputs["imports"]["get"] };

export function ImportResults({ job }: Props) {
  const unmatched = unmatchedCount(job.progress);
  const unlisted = unmatched - job.unmatched.length;

  return (
    <>
      {job.skippedCount > 0 && (
        <div className="note mt-5">
          <Icon name="info" />
          <span>
            {pluralize(job.skippedCount, "entry", "entries")} skipped (unsupported items like single
            episodes)
          </span>
        </div>
      )}
      {unmatched > 0 && (
        <section className="section--tight" aria-labelledby="unmatched-h">
          <SectionHead id="unmatched-h" title="Couldn't be matched" />
          <ul>
            {job.unmatched.map((item) => (
              <li key={item.id} className="kv">
                <span className="min-w-0 wrap-anywhere">
                  {item.title}
                  {item.year ? ` (${item.year})` : null}
                  {item.creator && <span className="dim"> · {item.creator}</span>}
                </span>
                <Link
                  className="btn btn--sm btn--soft"
                  href={searchPath(item.title)}
                  aria-label={`Search for ${item.title}`}
                >
                  <Icon name="search" size="sm" />
                  Search
                </Link>
              </li>
            ))}
          </ul>
          {unlisted > 0 && (
            <p className="hint mt-4">
              And {pluralize(unlisted, "more title")} that couldn't be matched
            </p>
          )}
        </section>
      )}
      <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: 26 }}>
        <Link className="btn btn--primary" href="/library">
          Open your library
        </Link>
        <Link className="btn btn--soft" href="/import">
          Import something else
        </Link>
      </div>
    </>
  );
}
