import Link from "next/link";
import { Medium } from "@/components/media/medium";
import { Average } from "@/components/media/score";
import { Shelf, TitleCard, YearMeta } from "@/components/media/title-card";
import { TitleNames } from "@/components/media/title-names";
import { WantFound } from "@/components/media/want-found";
import { HeadBones, ShelfBones } from "@/components/states/skeleton";
import { HideSuggestion, type Suggested } from "@/components/suggest/hide-suggestion";
import { GenreFilter, genreNamed } from "@/components/ui/genre-filter";
import { Icon } from "@/components/ui/icon";
import { LinkTabs } from "@/components/ui/link-tabs";
import { SectionHead } from "@/components/ui/section-head";
import { MEDIA, type MediaType } from "@/lib/media";
import { getQueryClient, trpc } from "@/trpc/server";
import { BecauseRow } from "./because-row";

type Suggestion = Suggested & { average: number | null };

function SuggestionActions({ title }: { title: Suggested }) {
  return (
    <span className="card__acts">
      <WantFound type={title.type} providerId={title.providerId} title={title.title} compact />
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

export function forYouPath(type?: MediaType, genre?: string): string {
  const params = new URLSearchParams();
  if (type) params.set("type", type);
  if (genre) params.set("genre", genre);
  return params.size > 0 ? `/recommendations?${params}` : "/recommendations";
}

type Props = {
  type?: MediaType;
  genre?: string;
};

export async function BecauseRows({ type, genre: genreAsked }: Props) {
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
          <span>Some suggestions could not be loaded right now</span>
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
          <Shelf>
            {linked.map((title) => (
              <TitleCard
                key={`${title.type}:${title.providerId}`}
                title={title}
                meta={
                  <>
                    <YearMeta title={title} />
                    <SuggestionActions title={title} />
                  </>
                }
                why={
                  <>
                    <span className="cross-bridge" aria-hidden="true">
                      <Medium type={title.becauseType} label={false} />
                      <span className="cross-bridge__arrow">→</span>
                      <Medium type={title.type} label={false} />
                    </span>
                    {title.matchKind === "universe" ? (
                      <>
                        Same universe as <TitleNames names={[title.because]} />
                      </>
                    ) : title.matchKind === "creator" ? (
                      <>
                        Same creator as <TitleNames names={[title.because]} />
                      </>
                    ) : (
                      <>
                        Like <TitleNames names={[title.because]} />
                        {title.sharedGenres.length > 0 && ` · ${title.sharedGenres.join(", ")}`}
                      </>
                    )}
                  </>
                }
              />
            ))}
          </Shelf>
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
