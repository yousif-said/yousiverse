import { ERAS } from "@yousiverse/api/words";
import { EraFilter } from "@/components/ui/era-filter";
import { GenreFilter, genreNamed } from "@/components/ui/genre-filter";
import { LinkSegmented, LinkTabs } from "@/components/ui/link-tabs";
import { SortMenu } from "@/components/ui/sort-menu";
import { eraHrefs } from "@/lib/eras";
import { LIBRARY_STATUSES, type LibraryStatus, STATUS_LABELS } from "@/lib/library";
import type { LibraryFilters as Filters, LibrarySort } from "@/lib/library-view";
import { MEDIA, type MediaType } from "@/lib/media";
import { sortChoices } from "@/lib/sorts";
import { PhoneFilters } from "./phone-filters";

type Props = {
  chosen: Filters & { sort: LibrarySort };
  hrefFor: (change: Filters) => string;
  types: { type: MediaType; count: number }[];
  statuses?: { status: LibraryStatus; count: number }[];
  genres: string[];
  ratingLabel: string;
};

/** The medium tabs and the row of filters over a library, whoever's it is. */
export function LibraryFilters({ chosen, hrefFor, types, statuses, genres, ratingLabel }: Props) {
  const { type, status, genre, era, sort } = chosen;
  const labels = { recent: "Recent", rating: ratingLabel, title: "A to Z" };
  const sorting = sortChoices(labels, sort, (to) => hrefFor({ sort: to }));
  const genreName = genreNamed(genres, genre);
  const eraName = ERAS.find((each) => each.slug === era)?.label;
  const all = types.reduce((sum, each) => sum + each.count, 0);
  const inStatuses = statuses?.reduce((sum, each) => sum + each.count, 0);

  return (
    <>
      <LinkTabs
        label="Filter by medium"
        choices={[
          {
            href: hrefFor({ type: undefined, genre: undefined }),
            label: "Everything",
            count: all,
            current: !type,
          },
          ...types.map((each) => ({
            href: hrefFor({ type: each.type, genre: undefined }),
            label: MEDIA[each.type].label,
            count: each.count,
            current: each.type === type,
            icon: MEDIA[each.type].icon,
            iconClassName: `c-${each.type}`,
          })),
        ]}
      />
      <PhoneFilters
        chosen={[
          ...(status ? [STATUS_LABELS[status]] : []),
          ...(genreName ? [genreName] : []),
          ...(eraName ? [eraName] : []),
          ...(sort === "recent" ? [] : [labels[sort === "lowest" ? "rating" : sort]]),
        ]}
      >
        <div className="toolbar">
          <div className="toolbar__group">
            <LinkSegmented
              small
              label="Filter by status"
              choices={[
                {
                  href: hrefFor({ status: undefined }),
                  label: "Any status",
                  count: inStatuses,
                  current: !status,
                },
                ...LIBRARY_STATUSES.map((option) => ({
                  href: hrefFor({ status: option }),
                  label: STATUS_LABELS[option],
                  count: statuses?.find((each) => each.status === option)?.count,
                  current: option === status,
                })),
              ]}
            />
            <GenreFilter
              genres={genres}
              chosen={genreName && genre}
              hrefFor={(to) => hrefFor({ genre: to })}
            />
            <EraFilter chosen={era} hrefs={eraHrefs((to) => hrefFor({ era: to }))} />
          </div>
          <div className="toolbar__group">
            <SortMenu {...sorting} />
          </div>
        </div>
      </PhoneFilters>
    </>
  );
}
