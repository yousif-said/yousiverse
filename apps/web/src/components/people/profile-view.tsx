import { Medium } from "@/components/media/medium";
import { StatusMenu } from "@/components/media/status-menu";
import { Shelf, TitleCard } from "@/components/media/title-card";
import { getMe } from "@/components/shell/viewer";
import { LinkSegmented, LinkTabs } from "@/components/ui/link-tabs";
import { SectionHead } from "@/components/ui/section-head";
import type { filtersFrom } from "@/lib/library-view";
import { getMarks } from "@/lib/marks";
import {
  LIBRARY_ID,
  PROFILE_TABS,
  type ProfilePeopleSide,
  type ProfileTab,
  profilePath,
} from "@/lib/profile";
import { getQueryClient, orNotFound, trpc } from "@/trpc/server";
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

export function getProfile(username: string, people?: ProfilePeopleSide) {
  return orNotFound(
    getQueryClient().fetchQuery(
      trpc.profiles.get.queryOptions({ username: decodeURIComponent(username) }),
    ),
    people ? `/u/${username}?people=${people}` : `/u/${username}`,
  );
}

type Props = {
  username: string;
  tab: ProfileTab;
  filters: ReturnType<typeof filtersFrom>;
  people?: ProfilePeopleSide;
  show?: number;
  asOthers?: boolean;
};

export async function ProfileView({
  username: asked,
  tab,
  filters,
  people,
  show,
  asOthers: askedAsOthers = false,
}: Props) {
  const asOthers = askedAsOthers || undefined;
  const queryClient = getQueryClient();
  const named = decodeURIComponent(asked).toLowerCase();
  void queryClient.prefetchQuery(trpc.profiles.stats.queryOptions({ username: named, asOthers }));
  prefetchTab(tab, { username: named, asOthers, filters, show });

  const profile = await getProfile(asked, people);
  const { username, isOwner } = profile;
  const [stats, viewer] = await Promise.all([
    queryClient.fetchQuery(trpc.profiles.stats.queryOptions({ username, asOthers })),
    getMe(),
  ]);
  const canEditStatus = Boolean(viewer && !asOthers);
  const viewerMarks = canEditStatus
    ? await getMarks(stats.highestRated.map((title) => title.mediaId))
    : null;

  const counts: Record<ProfileTab, number> = {
    library: stats.counts.titles,
    reviews: stats.counts.reviews,
    lists: stats.counts.lists,
    clubs: stats.counts.clubs,
  };
  const [firstName = profile.name] = profile.name.split(" ");

  return (
    <div className="page">
      <ProfileHeader profile={profile} viewer={viewer?.username ?? null} open={people} />
      {isOwner && (
        <div className="toolbar__group mt-5">
          <LinkSegmented
            small
            label="Preview profile as"
            choices={[
              { href: profilePath(username), label: "Your view", current: !asOthers },
              {
                href: profilePath(username, { asOthers: true }),
                label: "Public view",
                current: Boolean(asOthers),
              },
            ]}
          />
          <span className="hint">
            {asOthers
              ? "How others see your profile"
              : "Includes your private and friends-only items"}
          </span>
        </div>
      )}
      <TasteStrip
        stats={stats}
        rater={isOwner ? "you rate" : `${firstName} rates`}
        username={username}
        asOthers={asOthers}
      />

      {stats.highestRated.length > 0 && (
        <section className="section" aria-labelledby="highest-rated-heading">
          <SectionHead
            title={isOwner ? "Your highest rated" : `${firstName}’s highest rated`}
            id="highest-rated-heading"
          />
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
                    {viewerMarks && (
                      <span className="card__acts">
                        <StatusMenu
                          mediaId={title.mediaId}
                          type={title.type}
                          title={title.title}
                          releaseDate={title.releaseDate}
                          releaseYear={title.releaseYear}
                          status={viewerMarks.status.get(title.mediaId)}
                        />
                      </span>
                    )}
                  </>
                }
              />
            ))}
          </Shelf>
        </section>
      )}

      <section className="section jump" id={LIBRARY_ID}>
        <LinkTabs
          label="Profile sections"
          className="tabs--parts"
          choices={PROFILE_TABS.map((option) => ({
            href: profilePath(username, { tab: option, asOthers }),
            label: TAB_LABELS[option],
            current: option === tab,
            count: counts[option],
          }))}
        />
        <section className="section--tight" aria-label={TAB_LABELS[tab]}>
          {tab === "library" && (
            <ProfileLibrary
              owner={{ username, name: profile.name, picture: profile.picture }}
              isOwner={isOwner}
              asOthers={asOthers}
              canEditStatus={canEditStatus}
              filters={filters}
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
