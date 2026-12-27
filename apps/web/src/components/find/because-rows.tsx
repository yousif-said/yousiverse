import type { Era } from "@yousiverse/api/words";
import Link from "next/link";
import { CrossCard } from "@/components/media/cross-card";
import { Average } from "@/components/media/score";
import { StatusMenu } from "@/components/media/status-menu";
import { Shelf, TitleCard, Wall, YearMeta } from "@/components/media/title-card";
import { TitleNames } from "@/components/media/title-names";
import { HeadBones, ShelfBones } from "@/components/states/skeleton";
import { HideSuggestion, type Suggested } from "@/components/suggest/hide-suggestion";
import { EraFilter } from "@/components/ui/era-filter";
import { GenreFilter, genreNamed } from "@/components/ui/genre-filter";
import { Icon } from "@/components/ui/icon";
import { LinkTabs } from "@/components/ui/link-tabs";
import { PageHeader } from "@/components/ui/page-header";
import { Pager } from "@/components/ui/pager";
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
        releaseYear={title.releaseYear}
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

/** One part of For you in full: the picks, Across media, or the row of a title (its id). */
export type Part = "picks" | "across" | (string & {});

export type ForYouFilters = { type?: MediaType; genre?: string; era?: Era };

export function forYouPath(
  { type, genre, era }: ForYouFilters = {},
  show?: Part,
  page = 1,
): string {
  const params = new URLSearchParams();
  if (type) params.set("type", type);
  if (genre) params.set("genre", genre);
  if (era) params.set("era", era);
  if (show) params.set("show", show);
  if (show && page > 1) params.set("page", String(page));
  return params.size > 0 ? `/recommendations?${params}` : "/recommendations";
}

function SuggestionCard({ title }: { title: Suggestion & { because?: string[] } }) {
  return (
    <TitleCard
      title={title}
      meta={<SuggestionMeta title={title} />}
      why={
        title.because &&
        title.because.length > 0 && (
          <>
            Like <TitleNames names={title.because.slice(0, 2)} />
          </>
        )
      }
    />
  );
}

const cardKey = (title: { type: string; providerId: string }) =>
  `${title.type}:${title.providerId}`;

async function knownGenre(asked: string | undefined): Promise<string | undefined> {
  if (!asked) return undefined;
  const genres = await getQueryClient().fetchQuery(trpc.discover.genres.queryOptions({}));
  return genreNamed([...genres], asked) ? asked : undefined;
}

function CouldNotLoad() {
  return (
    <p role="status" className="note section">
      <Icon name="info" size="sm" />
      <span>Some suggestions couldn't load. Try again.</span>
    </p>
  );
}

type AllProps = { filters: ForYouFilters; show: Part; page: number };

export async function AllSuggestions({ filters, show, page }: AllProps) {
  const genre = await knownGenre(filters.genre);
  const { type, era } = filters;
  const { picks, linked, seed, more, incomplete } = await getQueryClient().fetchQuery(
    trpc.recommendations.forYouAll.queryOptions({
      of: show,
      page,
      types: type ? [type] : [],
      genre,
      era,
    }),
  );
  const heading =
    show === "picks" ? (
      "Top picks for you"
    ) : show === "across" ? (
      "Across media"
    ) : seed ? (
      <>
        {seed.author ? `More by ${seed.author}` : "Because you rated"}
        {!seed.author && (
          <>
            {" "}
            <cite>{seed.title}</cite>
          </>
        )}
      </>
    ) : (
      "More suggestions"
    );
  const nothing = picks.length + linked.length === 0;

  return (
    <>
      <PageHeader title={heading} />
      {incomplete && <CouldNotLoad />}
      {nothing && !incomplete ? (
        <div className="empty">
          <p>{page > 1 ? "No more suggestions" : "Nothing new to suggest yet"}</p>
          <Link
            className="btn btn--soft btn--sm"
            href={page > 1 ? forYouPath({ type, genre, era }, show) : "/recommendations"}
          >
            {page > 1 ? "Back to the start" : "Back to For you"}
          </Link>
        </div>
      ) : (
        <Wall>
          {picks.map((title) => (
            <SuggestionCard key={cardKey(title)} title={title} />
          ))}
          {linked.map((pick) => (
            <CrossCard key={cardKey(pick)} pick={pick} from />
          ))}
        </Wall>
      )}
      <Pager
        label="Suggestions"
        page={page}
        more={more}
        hrefFor={(to) => forYouPath({ type, genre, era }, show, to)}
      />
    </>
  );
}

export async function BecauseRows({ type, genre: genreAsked, era }: ForYouFilters) {
  const genre = await knownGenre(genreAsked);
  const { picks, morePicks, rows, linked, moreLinked, genres, types, hasLikedTitles, incomplete } =
    await getQueryClient().fetchQuery(
      trpc.recommendations.forYou.queryOptions({ types: type ? [type] : [], genre, era }),
    );
  const filters = { type, genre, era };
  const seeAll = (show: Part) => ({ href: forYouPath(filters, show), label: "See all" });
  const nothing = rows.length === 0 && picks.length === 0 && linked.length === 0;
  const filtered = Boolean(type || genre || era);

  return (
    <>
      {(types.length > 1 || filtered) && (
        <LinkTabs
          label="Medium"
          choices={[
            { href: forYouPath({ genre, era }), label: "Everything", current: !type },
            ...types.map((medium) => ({
              href: forYouPath({ type: medium, genre, era }),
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
          <GenreFilter
            genres={genres}
            chosen={genre}
            hrefFor={(to) => forYouPath({ type, genre: to, era })}
          />
          {hasLikedTitles && (
            <EraFilter
              chosen={era}
              hrefs={eraHrefs((to) => forYouPath({ type, genre, era: to }))}
            />
          )}
        </div>
      </div>

      {incomplete && <CouldNotLoad />}

      {picks.length > 0 && (
        <section className="section fy-studio" aria-labelledby="picks-h">
          <SectionHead
            id="picks-h"
            title="Top picks for you"
            sub="Matched across your favorites"
            more={morePicks ? seeAll("picks") : undefined}
          />
          <Shelf>
            {picks.map((title) => (
              <SuggestionCard key={cardKey(title)} title={title} />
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
        <section className="section fy-studio" aria-labelledby="linked-h">
          <SectionHead
            id="linked-h"
            title="Across media"
            sub="Movies, shows, games, and books from what you loved in another"
            more={moreLinked ? seeAll("across") : undefined}
          />
          <Shelf>
            {linked.map((pick) => (
              <CrossCard key={cardKey(pick)} pick={pick} from />
            ))}
          </Shelf>
        </section>
      )}

      {rows.map(({ seed, titles, more }) => (
        <BecauseRow
          key={cardKey(seed)}
          seed={seed}
          allHref={more ? forYouPath(filters, seed.mediaId) : undefined}
        >
          <Shelf>
            {titles.map((title) => (
              <SuggestionCard key={cardKey(title)} title={title} />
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
