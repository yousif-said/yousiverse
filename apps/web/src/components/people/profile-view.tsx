import { Medium } from "@/components/media/medium";
import { Shelf, TitleCard } from "@/components/media/title-card";
import { getViewer } from "@/components/shell/viewer";
import { Icon } from "@/components/ui/icon";
import { LinkSegmented, LinkTabs } from "@/components/ui/link-tabs";
import { SectionHead } from "@/components/ui/section-head";
import type { LibraryStatus } from "@/lib/library";
import type { MediaType } from "@/lib/media";
import {
  PROFILE_TABS,
  type ProfilePeopleSide,
  type ProfileTab,
  profilePath,
  profileTabPath,
} from "@/lib/profile";
import { getQueryClient, orNotFound, trpc } from "@/trpc/server";
import { MatchPanel } from "./match-panel";
import { ProfileHeader } from "./profile-header";
import {
  ProfileClubs,
  ProfileLibrary,
  ProfileLists,
  ProfileReviews,
  prefetchTab,
} from "./profile-tabs";
import { TasteStrip } from "./taste-strip";
import { TheirScore } from "./their-score";

const TAB_LABELS: Record<ProfileTab, string> = {
  library: "Library",
  reviews: "Reviews",
  lists: "Lists",
  clubs: "Clubs",
};

/** What a profile says when its owner does not usually share with everyone. */
const KEEPS_TO = {
  public: null,
  friends: {
    icon: "clubs",
    title: "Mostly for friends.",
    what: "shares with friends first, so some of what is here may be hidden from you.",
  },
  private: {
    icon: "lock",
    title: "Private profile.",
    what: "keeps things private, so you only see what was chosen to be shown.",
  },
} as const;

/** The profile a username in an address names, or the not-found page when nobody has it. */
export function getProfile(username: string, people?: ProfilePeopleSide) {
  return orNotFound(
    getQueryClient().fetchQuery(
      trpc.profiles.get.queryOptions({ username: decodeURIComponent(username) }),
    ),
    people ? `/u/${username}?people=${people}` : `/u/${username}`,
  );
}

type Props = {
  /** The username as the address has it. */
  username: string;
  tab: ProfileTab;
  /** Filters for the library tab. */
  type?: MediaType;
  status?: LibraryStatus;
  /** One of the two lists of people, to open over the profile from the start. */
  people?: ProfilePeopleSide;
  /** How many rows of the library or reviews to show, once "Show more" has been used. */
  show?: number;
  /** For the profile's owner: show it as everyone else sees it. */
  asOthers?: boolean;
};

/**
 * A person's profile: who they are, their taste in numbers, and what they share, one tab at a
 * time. The viewer sees only what they are allowed to. Its owner sees all of it, or switches
 * to what everyone else sees.
 */
export async function ProfileView({
  username: asked,
  tab,
  type,
  status,
  people,
  show,
  asOthers: askedAsOthers = false,
}: Props) {
  // Only the owner's view changes with this; the API ignores it from anyone else.
  const asOthers = askedAsOthers || undefined;
  const queryClient = getQueryClient();
  // Usernames are stored in lower case, so this is the name the profile will come back with.
  // Each of these checks for itself what the viewer may see; asking for them beside the profile
  // saves waiting for it first. Their answers are read below, once the profile is found.
  const named = decodeURIComponent(asked).toLowerCase();
  void queryClient.prefetchQuery(trpc.profiles.stats.queryOptions({ username: named, asOthers }));
  void queryClient.prefetchQuery(trpc.profiles.match.queryOptions({ username: named }));
  prefetchTab(tab, { username: named, asOthers, type, status, show });

  const profile = await getProfile(asked, people);
  const { username, isOwner } = profile;
  const [stats, match, viewer] = await Promise.all([
    queryClient.fetchQuery(trpc.profiles.stats.queryOptions({ username, asOthers })),
    queryClient.fetchQuery(trpc.profiles.match.queryOptions({ username })),
    getViewer(),
  ]);

  const counts: Record<ProfileTab, number> = {
    library: stats.counts.titles,
    reviews: stats.counts.reviews,
    lists: stats.counts.lists,
    clubs: stats.counts.clubs,
  };
  const keeps = KEEPS_TO[profile.keepsTo];
  const [firstName = profile.name] = profile.name.split(" ");

  return (
    <div className="page">
      <ProfileHeader profile={profile} viewer={viewer?.username ?? null} open={people} />
      {isOwner && (
        <div className="toolbar__group mt-5">
          <LinkSegmented
            small
            label="Whose view of your profile"
            choices={[
              { href: profilePath(username), label: "Your view", current: !asOthers },
              {
                href: profilePath(username, undefined, undefined, undefined, true),
                label: "Public view",
                current: Boolean(asOthers),
              },
            ]}
          />
          <span className="hint">
            {asOthers
              ? "How your profile appears to everybody."
              : "Includes your private and friends-only items."}
          </span>
        </div>
      )}
      {!isOwner && keeps && (
        <div className="note mt-5">
          <Icon name={keeps.icon} />
          <span>
            <b>{keeps.title}</b> {firstName} {keeps.what}
          </span>
        </div>
      )}
      {match && <MatchPanel match={match} />}
      <TasteStrip stats={stats} rater={isOwner ? "you rate" : `${firstName} rates`} />

      {stats.highestRated.length > 0 && (
        <section className="section" aria-labelledby="highest-rated-heading">
          <SectionHead title="Highest rated" id="highest-rated-heading" />
          <Shelf>
            {stats.highestRated.map((title) => (
              <TitleCard
                key={title.mediaId}
                title={title}
                meta={
                  <>
                    <Medium type={title.type} label={false} />
                    <TheirScore value={title.rating} username={username} mine={isOwner} />
                    <span>{title.releaseYear ?? ""}</span>
                  </>
                }
              />
            ))}
          </Shelf>
        </section>
      )}

      <section className="section">
        <LinkTabs
          label="Profile sections"
          choices={PROFILE_TABS.map((option) => ({
            href: profileTabPath(username, option, undefined, asOthers),
            label: TAB_LABELS[option],
            current: option === tab,
            count: counts[option],
          }))}
        />
        <section className="section--tight" aria-label={TAB_LABELS[tab]}>
          {tab === "library" && (
            <ProfileLibrary
              username={username}
              isOwner={isOwner}
              asOthers={asOthers}
              type={type}
              status={status}
              show={show}
            />
          )}
          {tab === "reviews" && (
            <ProfileReviews username={username} isOwner={isOwner} asOthers={asOthers} show={show} />
          )}
          {tab === "lists" && (
            <ProfileLists username={username} isOwner={isOwner} asOthers={asOthers} />
          )}
          {tab === "clubs" && (
            <ProfileClubs username={username} isOwner={isOwner} asOthers={asOthers} />
          )}
        </section>
      </section>
    </div>
  );
}
