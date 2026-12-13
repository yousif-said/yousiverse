import Link from "next/link";
import { Thumb } from "@/components/media/artwork";
import { Average } from "@/components/media/score";
import { Shelf, TitleCard, YearMeta } from "@/components/media/title-card";
import { TitleNames } from "@/components/media/title-names";
import { HeadBones, ShelfBones } from "@/components/states/skeleton";
import { HideSuggestion, type Suggested } from "@/components/suggest/hide-suggestion";
import { GenreFilter, genreNamed } from "@/components/ui/genre-filter";
import { Icon } from "@/components/ui/icon";
import { LinkTabs } from "@/components/ui/link-tabs";
import { SectionHead } from "@/components/ui/section-head";
import { formatRating } from "@/lib/format";
import { MEDIA, type MediaType, mediaPath } from "@/lib/media";
import { getQueryClient, trpc } from "@/trpc/server";

type Suggestion = Suggested & { average: number | null };

/** What goes under a suggestion's name: its medium and year, everyone's average, and the × that hides it. */
function SuggestionMeta({ title }: { title: Suggestion }) {
  return (
    <>
      <YearMeta title={title} />
      <Average value={title.average} />
      <HideSuggestion title={title} />
    </>
  );
}

export function forYouPath(type?: MediaType, genre?: string): string {
  const params = new URLSearchParams();
  if (type) params.set("type", type);
  if (genre) params.set("genre", genre);
  return params.size > 0 ? `/recommendations?${params}` : "/recommendations";
}

type Props = {
  /** Only this medium's suggestions. */
  type?: MediaType;
  /** Only this genre's, as the address names it. */
  genre?: string;
};

/**
 * For you: the best suggestions of all, a row for each title the person rated highly, and the
 * other media of the franchises they love, under the filters that narrow them. The first time,
 * similar titles are fetched from a provider, so this is rendered inside a `Suspense` boundary.
 */
export async function BecauseRows({ type, genre: genreAsked }: Props) {
  const queryClient = getQueryClient();
  // Any genre the app knows may be asked for; any other text in the address is no filter.
  const known = await queryClient.fetchQuery(trpc.discover.genres.queryOptions({}));
  const genre = genreNamed([...known], genreAsked) ? genreAsked : undefined;
  const { picks, rows, linked, genres, types, hasLikedTitles, incomplete } =
    await queryClient.fetchQuery(
      trpc.recommendations.forYou.queryOptions({ types: type ? [type] : [], genre }),
    );
  const nothing = rows.length === 0 && picks.length === 0 && linked.length === 0;
  const filtered = Boolean(type || genre);

  return (
    <>
      {(types.length > 1 || filtered) && (
        <LinkTabs
          label="Medium"
          choices={[
            { href: forYouPath(undefined, genre), label: "Everything", current: !type },
            ...types.map((medium) => ({
              href: forYouPath(medium, genre),
              label: MEDIA[medium].label,
              current: medium === type,
              icon: MEDIA[medium].icon,
              iconClassName: `c-${medium}`,
            })),
          ]}
        />
      )}
      <div className="toolbar toolbar--first mt-4">
        <GenreFilter genres={genres} chosen={genre} hrefFor={(to) => forYouPath(type, to)} />
      </div>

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
                meta={<SuggestionMeta title={title} />}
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

      {nothing && !incomplete && (
        <div className="empty section">
          {filtered ? (
            <>
              <p>Nothing to suggest with these filters.</p>
              <Link className="btn btn--soft btn--sm" href="/recommendations">
                Show everything
              </Link>
            </>
          ) : hasLikedTitles ? (
            <p>Nothing new to suggest yet. Rate a few more titles and check back.</p>
          ) : (
            <>
              <h2 className="d3">No suggestions yet.</h2>
              <p>Rate a title 7 or higher to get suggestions.</p>
              <Link className="btn btn--primary" href="/search">
                <Icon name="search" />
                Search for something you love
              </Link>
            </>
          )}
        </div>
      )}

      {linked.length > 0 && (
        <section className="section" aria-labelledby="linked-h">
          <SectionHead id="linked-h" title="In other media" />
          <Shelf>
            {linked.map((title) => (
              <TitleCard
                key={`${title.type}:${title.providerId}`}
                title={title}
                meta={
                  <>
                    <YearMeta title={title} />
                    <HideSuggestion title={title} />
                  </>
                }
                why={
                  <>
                    From <TitleNames names={[title.because]} />
                  </>
                }
              />
            ))}
          </Shelf>
        </section>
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
                  meta={<SuggestionMeta title={title} />}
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
