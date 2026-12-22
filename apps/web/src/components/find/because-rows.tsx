import type { Era } from "@yousiverse/api/words";
import Link from "next/link";
import { CrossCard } from "@/components/media/cross-card";
import { Average } from "@/components/media/score";
import { StatusMenu } from "@/components/media/status-menu";
import { Shelf, TitleCard, YearMeta } from "@/components/media/title-card";
import { TitleNames } from "@/components/media/title-names";
import { HeadBones, ShelfBones } from "@/components/states/skeleton";
import { HideSuggestion, type Suggested } from "@/components/suggest/hide-suggestion";
import { EraFilter } from "@/components/ui/era-filter";
import { GenreFilter, genreNamed } from "@/components/ui/genre-filter";
import { Icon } from "@/components/ui/icon";
import { LinkTabs } from "@/components/ui/link-tabs";
import { SectionHead } from "@/components/ui/section-head";
import { eraHrefs } from "@/lib/eras";
import { MEDIA, type MediaType } from "@/lib/media";
import { getQueryClient, trpc } from "@/trpc/server";
import { BecauseRow } from "./because-row";

type Suggestion = Suggested & { releaseDate: string | null; average: number | null };

function SuggestionActions({ title }: { title: Suggestion }) {
  return (
    <span className="card__acts">
      <StatusMenu
        type={title.type}
        providerId={title.providerId}
        title={title.title}
        releaseDate={title.releaseDate}
      />
      <HideSuggestion title={title} />
    </span>
  );
}

function SuggestionMeta({ title }: { title: Suggestion }) {
  return (
    <>
      <YearMeta title={title} />
      <Average value={title.average} />
      <SuggestionActions title={title} />
    </>
  );
}

export function forYouPath(type?: MediaType, genre?: string, era?: Era): string {
  const params = new URLSearchParams();
  if (type) params.set("type", type);
  if (genre) params.set("genre", genre);
  if (era) params.set("era", era);
  return params.size > 0 ? `/recommendations?${params}` : "/recommendations";
}

type Props = {
  type?: MediaType;
  genre?: string;
  era?: Era;
};

export async function BecauseRows({ type, genre: genreAsked, era }: Props) {
  const queryClient = getQueryClient();
  const genre = genreAsked
    ? genreNamed(
        [...(await queryClient.fetchQuery(trpc.discover.genres.queryOptions({})))],
        genreAsked,
      )
      ? genreAsked
      : undefined
    : undefined;
  const { picks, rows, linked, genres, types, hasLikedTitles, incomplete } =
    await queryClient.fetchQuery(
      trpc.recommendations.forYou.queryOptions({ types: type ? [type] : [], genre, era }),
    );
  const nothing = rows.length === 0 && picks.length === 0 && linked.length === 0;
  const filtered = Boolean(type || genre || era);

  return (
    <>
      {(types.length > 1 || filtered) && (
        <LinkTabs
          label="Medium"
          choices={[
            { href: forYouPath(undefined, genre, era), label: "Everything", current: !type },
            ...types.map((medium) => ({
              href: forYouPath(medium, genre, era),
              label: MEDIA[medium].label,
              current: medium === type,
              icon: MEDIA[medium].icon,
              iconClassName: `c-${medium}`,
            })),
          ]}
        />
      )}
      <div className="toolbar toolbar--first mt-4">
        <div className="toolbar__group">
          <GenreFilter genres={genres} chosen={genre} hrefFor={(to) => forYouPath(type, to, era)} />
          {hasLikedTitles && (
            <EraFilter chosen={era} hrefs={eraHrefs((to) => forYouPath(type, genre, to))} />
          )}
        </div>
      </div>

      {incomplete && (
        <p role="status" className="note section">
          <Icon name="info" size="sm" />
          <span>Some suggestions couldn't load</span>
        </p>
      )}

      {picks.length > 0 && (
        <section className="section fy-studio" aria-labelledby="picks-h">
          <SectionHead id="picks-h" title="Top picks for you" sub="Matched across your favorites" />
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
              <p>Nothing matches these filters</p>
              <Link className="btn btn--soft btn--sm" href="/recommendations">
                Show everything
              </Link>
            </>
          ) : hasLikedTitles ? (
            <p>Nothing new to suggest yet</p>
          ) : (
            <>
              <h2 className="d3">No suggestions yet</h2>
              <p>Rate a title 7 or higher to get suggestions</p>
              <Link className="btn btn--primary" href="/search">
                <Icon name="search" />
                Search for something you love
              </Link>
            </>
          )}
        </div>
      )}

      {linked.length > 0 && (
        <section className="section fy-cross" aria-labelledby="linked-h">
          <SectionHead
            id="linked-h"
            title="Across media"
            sub="Cross-medium picks inspired by what you loved"
          />
          <div className="shelf-wrap">
            <div className="cross-shelf">
              {linked.map((pick) => (
                <CrossCard key={`${pick.type}:${pick.providerId}`} pick={pick} hide />
              ))}
            </div>
          </div>
        </section>
      )}

      {rows.map(({ seed, titles }) => (
        <BecauseRow key={`${seed.type}:${seed.providerId}`} seed={seed}>
          <Shelf>
            {titles.map((title) => (
              <TitleCard
                key={`${title.type}:${title.providerId}`}
                title={title}
                meta={<SuggestionMeta title={title} />}
              />
            ))}
          </Shelf>
        </BecauseRow>
      ))}
    </>
  );
}

export function BecauseRowsPlaceholder() {
  return (
    <section className="section" role="status" aria-label="Finding suggestions">
      <HeadBones sub />
      <ShelfBones count={6} />
    </section>
  );
}
