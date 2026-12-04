import Link from "next/link";
import { Thumb } from "@/components/media/artwork";
import { Average } from "@/components/media/score";
import { Shelf, TitleCard, YearMeta } from "@/components/media/title-card";
import { TitleNames } from "@/components/media/title-names";
import { HeadBones, ShelfBones } from "@/components/states/skeleton";
import { Icon } from "@/components/ui/icon";
import { SectionHead } from "@/components/ui/section-head";
import { formatRating } from "@/lib/format";
import { mediaPath } from "@/lib/media";
import { getQueryClient, trpc } from "@/trpc/server";

/**
 * A row of suggestions for each title the person rated highly. The first time, similar titles
 * are fetched from a provider, so this is rendered inside a `Suspense` boundary.
 */
export async function BecauseRows() {
  const { picks, rows, hasLikedTitles, incomplete } = await getQueryClient().fetchQuery(
    trpc.recommendations.forYou.queryOptions(),
  );

  return (
    <>
      {incomplete && (
        <p role="status" className="note section">
          <Icon name="info" size="sm" />
          <span>Some suggestions could not be loaded right now. Try again in a little while.</span>
        </p>
      )}

      {picks.length > 0 && (
        <section className="section" aria-labelledby="picks-h">
          <SectionHead id="picks-h" title="Top picks for you" />
          <Shelf>
            {picks.map((title) => (
              <TitleCard
                key={`${title.type}:${title.providerId}`}
                title={title}
                meta={
                  <>
                    <YearMeta title={title} />
                    <Average value={title.average} />
                  </>
                }
                why={
                  <>
                    Like <TitleNames names={title.because.slice(0, 2)} />
                  </>
                }
              />
            ))}
          </Shelf>
        </section>
      )}

      {rows.length === 0 && picks.length === 0 && !incomplete && (
        <div className="empty section">
          {hasLikedTitles ? (
            <p>Nothing new to suggest yet. Rate a few more titles and check back.</p>
          ) : (
            <>
              <h2 className="d3">No suggestions yet.</h2>
              <p>Rate a title 7 or higher and suggestions will appear here.</p>
              <Link className="btn btn--primary" href="/search">
                <Icon name="search" />
                Search for something you love
              </Link>
            </>
          )}
        </div>
      )}

      {rows.map(({ seed, titles }) => {
        const headingId = `because-${seed.type}-${seed.providerId}`;
        const labelId = `${headingId}-label`;
        return (
          <section key={headingId} className="section" aria-labelledby={`${labelId} ${headingId}`}>
            <SectionHead
              id={headingId}
              art={<Thumb title={seed} decorative />}
              eyebrow={
                <span className="label" id={labelId}>
                  {seed.author ? `More by ${seed.author}` : "Because you rated"}
                </span>
              }
              title={
                <>
                  <Link href={mediaPath(seed.type, seed.providerId)}>{seed.title}</Link>{" "}
                  <span className="dimmer">{formatRating(seed.rating)}</span>
                </>
              }
            />
            <Shelf>
              {titles.map((title) => (
                <TitleCard
                  key={`${title.type}:${title.providerId}`}
                  title={title}
                  meta={
                    <>
                      <YearMeta title={title} />
                      <Average value={title.average} />
                    </>
                  }
                />
              ))}
            </Shelf>
          </section>
        );
      })}
    </>
  );
}

/** Stands in for the rows while the first of them loads: a heading's worth of space and a shelf. */
export function BecauseRowsPlaceholder() {
  return (
    <section className="section" role="status" aria-label="Finding suggestions">
      <HeadBones sub />
      <ShelfBones count={6} />
    </section>
  );
}
