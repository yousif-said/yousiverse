import type { RouterOutputs } from "@yousiverse/api";
import { Medium } from "@/components/media/medium";
import { Meter, Score } from "@/components/media/score";
import { TitleRow } from "@/components/media/title-row";
import { WantFound } from "@/components/media/want-found";
import { Avatar } from "@/components/ui/avatar";
import { Icon } from "@/components/ui/icon";
import { LinkSegmented, LinkTabs } from "@/components/ui/link-tabs";
import { Crumb } from "@/components/ui/page-header";
import { creatorPath, lineOfWork, ROLES, type Role, tradeOf } from "@/lib/creators";
import { STATUS_ICONS, statusLabel } from "@/lib/library";
import { MEDIA, MEDIA_TYPES, type MediaType } from "@/lib/media";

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
};

function Progress({ credits }: { credits: Creator["credits"] }) {
  const count = (status: string) => credits.filter((credit) => credit.status === status).length;
  const [finished, started, wanted] = [count("finished"), count("in_progress"), count("want")];
  const rated = credits.flatMap((credit) => (credit.rating !== null ? [credit.rating] : []));
  const average =
    rated.length > 0
      ? (rated.reduce((sum, value) => sum + value, 0) / rated.length / 4).toFixed(1)
      : null;

  return (
    <div className="match">
      <Meter value={(finished / credits.length) * 100} />
      <div>
        <b>
          {finished} of {credits.length}
        </b>
        <div className="hint mt-1">
          finished
          {started > 0 && ` · ${started} in progress`}
          {wanted > 0 && ` · ${wanted} wanted`}
          {average && ` · avg ${average}`}
        </div>
      </div>
    </div>
  );
}

const whenOut = (credit: Creator["credits"][number]) =>
  credit.releaseDate ?? (credit.releaseYear ? `${credit.releaseYear}-01-01` : "9999");

export function CreatorPage({ creator, type, role, sort }: Props) {
  const { credits } = creator;
  const media = MEDIA_TYPES.filter((one) => credits.some((credit) => credit.type === one));
  const roles = ROLES.filter(({ slug }) =>
    credits.some((credit) => credit.roles.some((did) => lineOfWork(did) === slug)),
  );
  const chosenType = media.find((one) => one === type);
  const chosenRole = roles.find(({ slug }) => slug === role)?.slug;
  const chosenSort: CreatorSort = isCreatorSort(sort) ? sort : "newest";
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

  const href = (
    nextType: MediaType | undefined,
    nextRole: Role | undefined,
    nextSort: CreatorSort = chosenSort,
  ) => {
    const params = new URLSearchParams();
    if (nextType) params.set("type", nextType);
    if (nextRole) params.set("role", nextRole);
    if (nextSort !== "newest") params.set("sort", nextSort);
    const query = params.toString();
    return `${creatorPath(creator.kind, creator.id)}${query ? `?${query}` : ""}`;
  };

  return (
    <div className="page">
      <Crumb href="/youniverses?tab=creators">Creators</Crumb>
      <header className="creator-head">
        <Avatar
          username={creator.name}
          name={creator.name}
          picture={creator.photoUrl}
          title={creator.name}
          size={72}
        />
        <div className="min-w-0">
          <h1 className="d2">{creator.name}</h1>
          <p className="creator-head__role">{tradeOf(creator.knownFor) ?? "Creator"}</p>
        </div>
        {credits.length > 0 && <Progress credits={credits} />}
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
            {credits.length > 1 && (
              <div className="toolbar__group max-w-full min-w-0">
                <span className="hint">Sort</span>
                <LinkSegmented
                  small
                  label="Sort"
                  choices={SORTS.map((option) => ({
                    href: href(chosenType, chosenRole, option),
                    label: SORT_LABELS[option],
                    current: option === chosenSort,
                  }))}
                />
              </div>
            )}
          </div>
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
        </>
      )}
    </div>
  );
}
