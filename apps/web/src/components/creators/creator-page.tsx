import type { RouterOutputs } from "@yousiverse/api";
import Link from "next/link";
import { Medium } from "@/components/media/medium";
import { Meter, Score } from "@/components/media/score";
import { TitleCard, Wall } from "@/components/media/title-card";
import { TitleRow } from "@/components/media/title-row";
import { WantFound } from "@/components/media/want-found";
import { Avatar } from "@/components/ui/avatar";
import { Icon } from "@/components/ui/icon";
import { LinkSegmented, LinkTabs } from "@/components/ui/link-tabs";
import { Crumb } from "@/components/ui/page-header";
import { SortMenu } from "@/components/ui/sort-menu";
import { creatorPath, lineOfWork, ROLES, type Role, tradeOf } from "@/lib/creators";
import { formatRating, pluralize } from "@/lib/format";
import { STATUS_ICONS, statusLabel } from "@/lib/library";
import { MEDIA, MEDIA_TYPES, type MediaType, mediaPath } from "@/lib/media";

type Creator = RouterOutputs["creators"]["get"];

const SORTS = ["newest", "oldest", "rating", "title"] as const;
type CreatorSort = (typeof SORTS)[number];
const SORT_LABELS: Record<CreatorSort, string> = {
  newest: "Newest",
  oldest: "Oldest",
  rating: "Your rating",
  title: "A to Z",
};
const isCreatorSort = (value: unknown): value is CreatorSort =>
  SORTS.includes(value as CreatorSort);

type Props = {
  creator: Creator;
  type?: string;
  role?: string;
  sort?: string;
  view?: string;
};

const whenOut = (credit: Creator["credits"][number]) =>
  credit.releaseDate ?? (credit.releaseYear ? `${credit.releaseYear}-01-01` : "9999");

export function CreatorPage({ creator, type, role, sort, view }: Props) {
  const { credits } = creator;
  const media = MEDIA_TYPES.filter((one) => credits.some((credit) => credit.type === one));
  const roles = ROLES.filter(({ slug }) =>
    credits.some((credit) => credit.roles.some((did) => lineOfWork(did) === slug)),
  );
  const chosenType = media.find((one) => one === type);
  const chosenRole = roles.find(({ slug }) => slug === role)?.slug;
  const chosenSort: CreatorSort = isCreatorSort(sort) ? sort : "newest";
  const chosenView = view === "list" ? "list" : "grid";
  const inRole = (credit: Creator["credits"][number], wanted: Role | undefined) =>
    !wanted || credit.roles.some((did) => lineOfWork(did) === wanted);
  const filtered = credits.filter(
    (credit) => (!chosenType || credit.type === chosenType) && inRole(credit, chosenRole),
  );
  const shown = [...filtered].sort((a, b) => {
    if (chosenSort === "oldest") {
      return whenOut(a).localeCompare(whenOut(b)) || a.title.localeCompare(b.title);
    }
    if (chosenSort === "rating") {
      return (
        (b.rating ?? -1) - (a.rating ?? -1) ||
        whenOut(b).localeCompare(whenOut(a)) ||
        a.title.localeCompare(b.title)
      );
    }
    if (chosenSort === "title") {
      return a.title.localeCompare(b.title) || whenOut(b).localeCompare(whenOut(a));
    }
    return whenOut(b).localeCompare(whenOut(a)) || a.title.localeCompare(b.title);
  });

  const finished = credits.filter((c) => c.status === "finished").length;
  const rated = credits.flatMap((c) =>
    c.rating !== null
      ? [{ title: c.title, rating: c.rating, type: c.type, providerId: c.providerId }]
      : [],
  );
  const average =
    rated.length > 0
      ? (rated.reduce((sum, item) => sum + item.rating, 0) / rated.length / 4).toFixed(1)
      : null;
  const highest = [...rated].sort((a, b) => b.rating - a.rating)[0] ?? null;

  const href = (
    nextType: MediaType | undefined,
    nextRole: Role | undefined,
    nextSort: CreatorSort = chosenSort,
    nextView: "grid" | "list" = chosenView,
  ) => {
    const params = new URLSearchParams();
    if (nextType) params.set("type", nextType);
    if (nextRole) params.set("role", nextRole);
    if (nextSort !== "newest") params.set("sort", nextSort);
    if (nextView === "list") params.set("view", "list");
    const query = params.toString();
    return `${creatorPath(creator.kind, creator.id)}${query ? `?${query}` : ""}`;
  };

  return (
    <div className="page">
      <Crumb href="/youniverses?tab=creators">Creators</Crumb>
      <header className="creator-spot">
        <div className="creator-spot__main">
          <Avatar
            username={creator.name}
            name={creator.name}
            picture={creator.photoUrl}
            title={creator.name}
            size={88}
          />
          <div className="min-w-0">
            <h1 className="d2">{creator.name}</h1>
            <div className="creator-spot__meta">
              <span className="chip">{tradeOf(creator.knownFor) ?? "Creator"}</span>
              <span className="hint">{pluralize(credits.length, "title")}</span>
            </div>
          </div>
        </div>
        {credits.length > 0 && (
          <div className="creator-spot__stats">
            <div className="creator-stat">
              <Meter value={(finished / credits.length) * 100} />
              <div>
                <b>
                  {finished} of {credits.length}
                </b>
                <span className="hint block">Completed</span>
              </div>
            </div>
            {average && (
              <div className="creator-stat">
                <div>
                  <b className="mono">{average}</b>
                  <span className="hint block">Your average</span>
                </div>
              </div>
            )}
            {highest && (
              <Link
                href={mediaPath(highest.type, highest.providerId)}
                className="creator-stat creator-stat--link"
              >
                <div className="min-w-0">
                  <b className="truncate block">{highest.title}</b>
                  <span className="hint block">Top rated · {formatRating(highest.rating)}</span>
                </div>
              </Link>
            )}
          </div>
        )}
      </header>

      {credits.length === 0 ? (
        <div className="empty">
          <p>No titles listed for {creator.name}</p>
        </div>
      ) : (
        <>
          {media.length > 1 && (
            <LinkTabs
              label="Medium"
              choices={[
                {
                  href: href(undefined, chosenRole),
                  label: "Everything",
                  current: !chosenType,
                  count: credits.filter((credit) => inRole(credit, chosenRole)).length,
                },
                ...media.map((one) => ({
                  href: href(one, chosenRole),
                  label: MEDIA[one].label,
                  current: chosenType === one,
                  icon: MEDIA[one].icon,
                  iconClassName: `c-${one}`,
                  count: credits.filter(
                    (credit) => credit.type === one && inRole(credit, chosenRole),
                  ).length,
                })),
              ]}
            />
          )}
          <div className="toolbar">
            <div className="toolbar__group max-w-full min-w-0">
              {roles.length > 1 && (
                <LinkSegmented
                  small
                  label="Line of work"
                  choices={[
                    { href: href(chosenType, undefined), label: "All", current: !chosenRole },
                    ...roles.map(({ slug, label }) => ({
                      href: href(chosenType, slug),
                      label,
                      current: chosenRole === slug,
                    })),
                  ]}
                />
              )}
            </div>
            <div className="toolbar__group max-w-full min-w-0">
              {credits.length > 1 && (
                <SortMenu
                  chosen={chosenSort}
                  choices={SORTS.map((option) => ({
                    value: option,
                    label: SORT_LABELS[option],
                    href: href(chosenType, chosenRole, option, chosenView),
                  }))}
                />
              )}
              <LinkSegmented
                small
                label="View"
                choices={[
                  {
                    href: href(chosenType, chosenRole, chosenSort, "grid"),
                    label: "Grid",
                    icon: "grid",
                    current: chosenView === "grid",
                  },
                  {
                    href: href(chosenType, chosenRole, chosenSort, "list"),
                    label: "List",
                    icon: "list",
                    current: chosenView === "list",
                  },
                ]}
              />
            </div>
          </div>

          {chosenView === "grid" ? (
            <Wall>
              {shown.map((credit) => (
                <TitleCard
                  key={`${credit.type}:${credit.providerId}`}
                  title={credit}
                  status={credit.status}
                  meta={
                    <>
                      <Medium type={credit.type} label={false} />
                      <Score value={credit.rating} />
                      <span>{credit.releaseYear ?? "TBA"}</span>
                      {!credit.status && (
                        <span className="card__acts">
                          <WantFound
                            type={credit.type}
                            providerId={credit.providerId}
                            title={credit.title}
                            compact
                          />
                        </span>
                      )}
                    </>
                  }
                />
              ))}
            </Wall>
          ) : (
            <ul className="rows works section--tight">
              {shown.map((credit) => (
                <li key={`${credit.type}:${credit.providerId}`}>
                  <TitleRow
                    title={credit}
                    sub={
                      <>
                        <Medium type={credit.type} />
                        <span className="mono">{credit.releaseYear ?? "TBA"}</span>
                        {creator.kind === "person" && <span>{credit.roles.join(", ")}</span>}
                      </>
                    }
                    end={
                      <>
                        <Score value={credit.rating} />
                        {credit.status ? (
                          <span className="chip">
                            <Icon name={STATUS_ICONS[credit.status]} size="sm" />
                            {statusLabel(credit.status, credit.type)}
                          </span>
                        ) : (
                          <WantFound
                            type={credit.type}
                            providerId={credit.providerId}
                            title={credit.title}
                          />
                        )}
                      </>
                    }
                  />
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </div>
  );
}
