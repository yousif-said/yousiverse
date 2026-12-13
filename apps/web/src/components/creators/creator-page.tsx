import type { RouterOutputs } from "@yousiverse/api";
import { Medium } from "@/components/media/medium";
import { Meter, Score } from "@/components/media/score";
import { TitleRow } from "@/components/media/title-row";
import { WantFound } from "@/components/media/want-found";
import { Avatar } from "@/components/ui/avatar";
import { Icon } from "@/components/ui/icon";
import { LinkSegmented, LinkTabs } from "@/components/ui/link-tabs";
import { Crumb, PageHeader } from "@/components/ui/page-header";
import { creatorPath, lineOfWork, ROLES, type Role, tradeOf } from "@/lib/creators";
import { STATUS_ICONS, statusLabel } from "@/lib/library";
import { MEDIA, MEDIA_TYPES, type MediaType } from "@/lib/media";

type Creator = RouterOutputs["creators"]["get"];

type Props = {
  creator: Creator;
  /** The medium and the line of work picked in the address, if any. */
  type?: string;
  role?: string;
};

const SOURCES = { person: "TMDB", author: "Open Library" };

/** How far the viewer is through everything a creator made. */
function Progress({ credits }: { credits: Creator["credits"] }) {
  const count = (status: string) => credits.filter((credit) => credit.status === status).length;
  const [finished, started, wanted] = [count("finished"), count("in_progress"), count("want")];
  return (
    <div className="match">
      <Meter value={(finished / credits.length) * 100} />
      <div>
        <b>
          {finished} of {credits.length}
        </b>
        <div className="hint mt-1">
          finished by you
          {started > 0 && `, ${started} in progress`}
          {wanted > 0 && `, ${wanted} wanted`}
        </div>
      </div>
    </div>
  );
}

/**
 * A creator's own Youniverse: who they are, how much of what they made the viewer has
 * finished, and everything they made, newest first, each with the viewer's status and rating.
 * A title the viewer does not have can be wanted from here, one at a time.
 */
export function CreatorPage({ creator, type, role }: Props) {
  const { credits } = creator;
  const media = MEDIA_TYPES.filter((one) => credits.some((credit) => credit.type === one));
  const roles = ROLES.filter(({ slug }) =>
    credits.some((credit) => credit.roles.some((did) => lineOfWork(did) === slug)),
  );
  // A medium or a line of work they have nothing in is passed over, as if it had not been asked for.
  const chosenType = media.find((one) => one === type);
  const chosenRole = roles.find(({ slug }) => slug === role)?.slug;
  const inRole = (credit: Creator["credits"][number], wanted: Role | undefined) =>
    !wanted || credit.roles.some((did) => lineOfWork(did) === wanted);
  const shown = credits.filter(
    (credit) => (!chosenType || credit.type === chosenType) && inRole(credit, chosenRole),
  );
  const href = (nextType: MediaType | undefined, nextRole: Role | undefined) => {
    const params = new URLSearchParams();
    if (nextType) params.set("type", nextType);
    if (nextRole) params.set("role", nextRole);
    const query = params.toString();
    return `${creatorPath(creator.kind, creator.id)}${query ? `?${query}` : ""}`;
  };

  return (
    <div className="page">
      <Crumb href="/youniverses?tab=creators">Creators</Crumb>
      <PageHeader
        size="item"
        title={creator.name}
        eyebrow={
          <Avatar
            username={creator.name}
            name={creator.name}
            picture={creator.photoUrl}
            title={creator.name}
            size={72}
          />
        }
        lede={`${tradeOf(creator.knownFor) ?? "Creator"}. From ${SOURCES[creator.kind]}.`}
      />
      {credits.length === 0 ? (
        <div className="empty">
          <p>Nothing is listed for {creator.name}.</p>
        </div>
      ) : (
        <>
          <Progress credits={credits} />
          {(media.length > 1 || roles.length > 1) && (
            <div className="toolbar">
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
          )}
          <ul className="rows works section--tight">
            {shown.map((credit) => (
              <li key={`${credit.type}:${credit.providerId}`}>
                <TitleRow
                  title={credit}
                  sub={
                    <>
                      <Medium type={credit.type} />
                      <span className="mono">{credit.releaseYear ?? "TBA"}</span>
                      {/* Every one of an author's books would say "Author". */}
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
