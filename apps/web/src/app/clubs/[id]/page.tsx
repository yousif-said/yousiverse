import type { RouterOutputs } from "@yousiverse/api";
import { DRAWN_PREFIX } from "@yousiverse/api/drawings";
import { cn } from "cn";
import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { FollowButton } from "@/components/follow-button";
import { Thumb } from "@/components/media/artwork";
import { Medium } from "@/components/media/medium";
import { Average, Score } from "@/components/media/score";
import { StatusMenu } from "@/components/media/status-menu";
import { TitleCard, Wall } from "@/components/media/title-card";
import { MemberName } from "@/components/member-name";
import { PersonRow } from "@/components/people/person-row";
import { TheirScore } from "@/components/people/their-score";
import { ReportButton } from "@/components/safety/report-button";
import { getMe } from "@/components/shell/viewer";
import { AddClubPick } from "@/components/together/add-found";
import { ClubBanner } from "@/components/together/club-banner";
import { DeclineInvitationButton } from "@/components/together/club-invitation";
import { ClubMembership } from "@/components/together/club-membership";
import { AccessChip, PostCount } from "@/components/together/club-parts";
import { ClubSettings } from "@/components/together/club-settings";
import { CopyLinkButton } from "@/components/together/copy-link-button";
import { CurrentPickButton } from "@/components/together/current-pick-button";
import { InviteFriendsButton } from "@/components/together/invite-friends-button";
import { RemovePickButton } from "@/components/together/remove-pick-button";
import { StartDiscussionButton } from "@/components/together/start-discussion-button";
import { Ambient } from "@/components/ui/ambient";
import { Avatar } from "@/components/ui/avatar";
import { Icon } from "@/components/ui/icon";
import { LinkTabs, MediumPills } from "@/components/ui/link-tabs";
import { Crumb, PageHeader } from "@/components/ui/page-header";
import { SectionHead } from "@/components/ui/section-head";
import { ShowMore } from "@/components/ui/show-more";
import { SortMenu } from "@/components/ui/sort-menu";
import { clubPath, discussionPath } from "@/lib/clubs";
import { agoLabel, dayOf, midSentence } from "@/lib/days";
import { pluralize } from "@/lib/format";
import { SHOW_STEP, shownFrom } from "@/lib/library-view";
import { getMarks } from "@/lib/marks";
import { isMediaType, MEDIA, type MediaType, mediaPath } from "@/lib/media";
import { returnTo } from "@/lib/return-to";
import { byRating, sortChoices } from "@/lib/sorts";
import { ambientOf, titleKey, tonedClass, toneStyle } from "@/lib/titles";
import { getQueryClient, orNotFound, trpc } from "@/trpc/server";

type Props = PageProps<"/clubs/[id]">;
type ClubPick = RouterOutputs["clubs"]["picks"][number];
type Discussion = RouterOutputs["discussions"]["list"][number];

const MEMBERS_IN_HEAD = 6;

const TABS = ["discussions", "picks", "members"] as const;
type Tab = (typeof TABS)[number];
const TAB_LABELS: Record<Tab, string> = {
  discussions: "Discussions",
  picks: "Picks",
  members: "Members",
};

const PICK_SORT_LABELS = { recent: "Recent", rating: "Club average", title: "A to Z" };
const PICK_SORTS = ["recent", "rating", "lowest", "title"] as const;
type PickSort = (typeof PICK_SORTS)[number];

async function getClub({ params, searchParams }: Pick<Props, "params" | "searchParams">) {
  const [{ id }, asked] = await Promise.all([params, searchParams]);
  const { invite, type, tab, sort, show } = asked;
  const code = typeof invite === "string" ? invite : undefined;
  const club = await orNotFound(
    getQueryClient().fetchQuery(trpc.clubs.get.queryOptions({ id, invite: code })),
    returnTo(`/clubs/${id}`, asked, ["invite", "tab", "type", "sort"]),
  );
  return {
    club,
    invite: code,
    type: isMediaType(type) ? type : undefined,
    tab: TABS.find((each) => each === tab),
    sort: PICK_SORTS.find((each) => each === sort) ?? "recent",
    limit: shownFrom(show) ?? SHOW_STEP,
  };
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const { club } = await getClub(props);
  return { title: club.name, description: club.description };
}

async function siteOrigin(): Promise<string> {
  const requestHeaders = await headers();
  const host = requestHeaders.get("x-forwarded-host") ?? requestHeaders.get("host") ?? "localhost";
  const protocol =
    requestHeaders.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  return `${protocol}://${host}`;
}

function ClubRating({ rating }: { rating: ClubPick["clubRating"] }) {
  if (!rating) return <span>No club ratings yet</span>;
  return (
    <>
      <Average value={rating.average} of="Club average" />
      <span>
        from {rating.count}
        <span className="sr-only"> {rating.count === 1 ? "rating" : "ratings"}</span>
      </span>
    </>
  );
}

function DiscussionRow({ clubId, discussion }: { clubId: string; discussion: Discussion }) {
  const { about } = discussion;
  const lastActive = midSentence(agoLabel(dayOf(new Date(discussion.activeAt))));
  return (
    <li>
      <Link className="thread club-thread-card" href={discussionPath(clubId, discussion.id)}>
        {about ? (
          <Thumb title={about} link={false} />
        ) : (
          <span className="thread__open club-hash" aria-hidden="true">
            #
          </span>
        )}
        <div className="min-w-0">
          <div className="thread__about">
            {about ? (
              <>
                <Medium type={about.type} label={false} />
                <cite>{about.title}</cite>
              </>
            ) : (
              <span>General</span>
            )}
          </div>
          <div className="thread__t">{discussion.title}</div>
          <div className="thread__s">
            <Avatar
              username={discussion.author}
              name={discussion.authorName}
              picture={discussion.authorPicture}
              size={20}
            />
            <span>
              <b className="who">{discussion.author ?? "A Yousiverse member"}</b> ·{" "}
              {discussion.replyCount > 0 ? `last reply ${lastActive}` : "no replies yet"}
            </span>
          </div>
        </div>
        <PostCount replies={discussion.replyCount} />
      </Link>
    </li>
  );
}

export default async function ClubPage(props: Props) {
  const { id } = await props.params;
  void getQueryClient().prefetchQuery(trpc.clubs.picks.queryOptions({ id }));
  void getQueryClient().prefetchQuery(trpc.discussions.list.queryOptions({ clubId: id }));
  void getQueryClient().prefetchQuery(trpc.clubs.currentPick.queryOptions({ id }));
  const [{ club, invite, type, tab, sort, limit }, viewer] = await Promise.all([
    getClub(props),
    getMe(),
  ]);
  const inside = club.isMember || club.access === "public";
  const [picks, discussions, current] = inside
    ? await Promise.all([
        getQueryClient().fetchQuery(trpc.clubs.picks.queryOptions({ id: club.id })),
        getQueryClient().fetchQuery(trpc.discussions.list.queryOptions({ clubId: club.id })),
        getQueryClient().fetchQuery(trpc.clubs.currentPick.queryOptions({ id: club.id })),
      ])
    : [[], [], null];
  const marks = await getMarks(picks.map((pick) => pick.mediaId));
  const lead = current ?? picks[0];
  const only = type && club.mediaTypes.includes(type) ? type : undefined;
  const filtered = only ? picks.filter((pick) => pick.type === only) : picks;
  const sorted =
    sort === "recent"
      ? [...filtered].sort((a, b) => Number(b.isCurrent) - Number(a.isCurrent))
      : [...filtered].sort(
          (a, b) =>
            (sort === "title" ? 0 : byRating(sort, a.clubRating?.average, b.clubRating?.average)) ||
            a.title.localeCompare(b.title),
        );
  const shownTab: Tab = only ? "picks" : (tab ?? "discussions");
  const tabPath = (to: Tab) =>
    to === "discussions" ? clubPath(club.id) : `${clubPath(club.id)}?tab=${to}`;
  const picksOf = (choice: { type?: MediaType; sort?: PickSort; show?: number }) => {
    const query = new URLSearchParams({ tab: "picks" });
    if (choice.type) query.set("type", choice.type);
    if (choice.sort && choice.sort !== "recent") query.set("sort", choice.sort);
    if (choice.show) query.set("show", String(choice.show));
    return `${clubPath(club.id)}?${query}`;
  };
  const counts: Record<Tab, number> = {
    discussions: discussions.length,
    picks: picks.length,
    members: club.memberCount,
  };

  const pickedBy = (pick: ClubPick) => {
    if (!pick.addedBy) return "a Yousiverse member";
    return pick.addedBy === viewer?.username ? "you" : pick.addedBy;
  };

  return (
    <>
      <Ambient src={lead ? ambientOf(lead) : null} tone={lead} />
      <div className={cn("page", tonedClass(lead))} style={toneStyle(lead)}>
        <Crumb href="/clubs">Clubs</Crumb>
        <div className="club-server-head">
          <ClubBanner types={club.mediaTypes} picture={club.picture} className="clubsky" />
          <PageHeader
            size="item"
            title={club.name}
            eyebrow={
              <div className="tile__meta">
                <span className="inline-flex gap-3">
                  {club.mediaTypes.map((mediaType) => (
                    <span key={mediaType} className={`med med--${mediaType}`}>
                      <Icon name={MEDIA[mediaType].icon} size="sm" />
                      {MEDIA[mediaType].label}
                    </span>
                  ))}
                </span>
                <AccessChip access={club.access} />
              </div>
            }
            actions={
              <>
                {club.isMember && <InviteFriendsButton clubId={club.id} />}
                {club.isOwner ? (
                  <>
                    <CopyLinkButton path={clubPath(club.id, club.inviteCode)}>
                      <Icon name="link" />
                      Copy invite link
                    </CopyLinkButton>
                    <ClubSettings
                      club={club}
                      inviteLink={`${await siteOrigin()}${clubPath(club.id, club.inviteCode)}`}
                    />
                  </>
                ) : (
                  (club.isMember || club.canJoin) && (
                    <ClubMembership
                      club={{ id: club.id, name: club.name, access: club.access }}
                      isMember={club.isMember}
                      invite={invite}
                    />
                  )
                )}
                {club.invitation && (
                  <DeclineInvitationButton
                    club={{ id: club.id, name: club.name }}
                    leaveTo="/clubs"
                  />
                )}
              </>
            }
          >
            {club.description && <p className="lede whitespace-pre-line">{club.description}</p>}
            <div className="tile__meta">
              {club.members.length > 0 && (
                <span className="avs">
                  {club.members.slice(0, MEMBERS_IN_HEAD).map((member) => (
                    <Avatar
                      key={member.username}
                      username={member.username}
                      name={member.name}
                      picture={member.picture}
                      size={28}
                      linked
                    />
                  ))}
                </span>
              )}
              <span>
                {pluralize(club.memberCount, "member")} · Admin:{" "}
                {club.isOwner ? "you" : <MemberName username={club.owner} />}
              </span>
              {inside && !club.isOwner && (
                <ReportButton
                  about={{ subject: "club", clubId: club.id, name: club.name }}
                  label="Report club"
                />
              )}
              {inside &&
                !club.isOwner &&
                club.picture &&
                !club.picture.startsWith(DRAWN_PREFIX) && (
                  <ReportButton
                    about={{ subject: "club_picture", clubId: club.id, name: club.name }}
                    label="Report banner"
                  />
                )}
            </div>
          </PageHeader>
        </div>

        {club.invitation && (
          <p className="note mt-5">
            <Icon name="clubs" />
            <span>
              <MemberName username={club.invitation.by} /> invited you to this club
            </span>
          </p>
        )}

        {inside ? (
          <>
            <LinkTabs
              label="Parts of this club"
              className="tabs--parts section--tight"
              choices={TABS.map((each) => ({
                href: tabPath(each),
                label: TAB_LABELS[each],
                count: counts[each],
                current: each === shownTab,
              }))}
            />
            <div className="club-main section--tight">
              {shownTab === "discussions" && (
                <>
                  {current && (
                    <section className="panel club-spotlight" aria-labelledby="current-h">
                      <SectionHead title="Current pick" id="current-h" />
                      <div className="nowpick">
                        <Thumb title={current} size="medium" decorative />
                        <div className="min-w-0">
                          <Link
                            className="nowpick__title"
                            href={mediaPath(current.type, current.providerId)}
                          >
                            {current.title}
                          </Link>
                          <div className="row__sub">
                            <Medium type={current.type} />
                            <span>{current.releaseYear ?? "TBA"}</span>
                            <ClubRating rating={current.clubRating} />
                          </div>
                          {current.ratings.length > 0 && (
                            <ul className="nowpick__ratings" aria-label="Members' ratings">
                              {current.ratings.map((rating) => (
                                <li key={rating.username}>
                                  <Avatar
                                    username={rating.username}
                                    name={rating.name}
                                    picture={rating.picture}
                                    size={28}
                                    linked
                                  />
                                  {rating.isViewer ? (
                                    <span>You</span>
                                  ) : (
                                    <MemberName username={rating.username} />
                                  )}
                                  <TheirScore
                                    username={rating.username}
                                    value={rating.value}
                                    mine={rating.isViewer}
                                  />
                                </li>
                              ))}
                            </ul>
                          )}
                          <div className="nowpick__acts">
                            {current.discussion && (
                              <Link
                                className="btn btn--primary btn--sm"
                                href={discussionPath(club.id, current.discussion.id)}
                              >
                                <Icon name="msg" size="sm" />
                                Join discussion
                              </Link>
                            )}
                            {club.isOwner && (
                              <CurrentPickButton
                                clubId={club.id}
                                mediaId={null}
                                title={current.title}
                              />
                            )}
                          </div>
                        </div>
                      </div>
                    </section>
                  )}

                  <section className="panel" aria-labelledby="discussions-h">
                    <SectionHead
                      title="Discussions"
                      id="discussions-h"
                      sub={pluralize(discussions.length, "discussion")}
                      action={
                        club.isMember ? (
                          <StartDiscussionButton
                            clubId={club.id}
                            picks={picks.map(({ mediaId, title }) => ({ mediaId, title }))}
                          />
                        ) : undefined
                      }
                    />
                    {discussions.length === 0 ? (
                      <div className="empty">
                        <p>No discussions yet</p>
                      </div>
                    ) : (
                      <ul className="club-threads">
                        {discussions.slice(0, limit).map((discussion) => (
                          <DiscussionRow
                            key={discussion.id}
                            clubId={club.id}
                            discussion={discussion}
                          />
                        ))}
                      </ul>
                    )}
                    {discussions.length > limit && (
                      <ShowMore href={`${clubPath(club.id)}?show=${limit + SHOW_STEP}`} />
                    )}
                  </section>
                </>
              )}
              {shownTab === "picks" && (
                <section className="panel" aria-labelledby="picks-h">
                  <SectionHead
                    title="Club picks"
                    id="picks-h"
                    sub={pluralize(picks.length, "pick")}
                    action={
                      club.isMember ? (
                        <AddClubPick
                          clubId={club.id}
                          types={club.mediaTypes}
                          added={picks.map(titleKey)}
                        />
                      ) : undefined
                    }
                  />
                  {picks.length > 0 && club.mediaTypes.length > 1 && (
                    <MediumPills
                      choices={[
                        {
                          href: picksOf({ sort }),
                          label: "Everything",
                          count: picks.length,
                          current: !only,
                        },
                        ...club.mediaTypes.map((medium) => ({
                          href: picksOf({ type: medium, sort }),
                          label: MEDIA[medium].label,
                          count: picks.filter((pick) => pick.type === medium).length,
                          current: medium === only,
                          icon: MEDIA[medium].icon,
                          iconClassName: `c-${medium}`,
                        })),
                      ]}
                    />
                  )}
                  {picks.length > 1 && (
                    <div className="toolbar">
                      <div className="toolbar__group ml-auto">
                        <SortMenu
                          {...sortChoices(PICK_SORT_LABELS, sort, (to) =>
                            picksOf({ type: only, sort: to }),
                          )}
                        />
                      </div>
                    </div>
                  )}
                  {picks.length === 0 ? (
                    <div className="empty">
                      <p>No picks yet</p>
                    </div>
                  ) : only && sorted.length === 0 ? (
                    <div className="empty">
                      <p>{`No ${MEDIA[only].plural} picked yet`}</p>
                      <Link className="btn btn--soft btn--sm" href={tabPath("picks")}>
                        Show every pick
                      </Link>
                    </div>
                  ) : (
                    <Wall>
                      {sorted.slice(0, limit).map((pick) => {
                        const mine = marks.rating.get(pick.mediaId);
                        return (
                          <TitleCard
                            key={pick.mediaId}
                            title={pick}
                            status={marks.status.get(pick.mediaId)}
                            tag={pick.isCurrent ? "Current pick" : undefined}
                            meta={
                              <>
                                {!only && club.mediaTypes.length > 1 && (
                                  <Medium type={pick.type} label={false} />
                                )}
                                <ClubRating rating={pick.clubRating} />
                                {viewer && (
                                  <span className="card__acts">
                                    <StatusMenu
                                      mediaId={pick.mediaId}
                                      type={pick.type}
                                      title={pick.title}
                                      releaseDate={pick.releaseDate}
                                      releaseYear={pick.releaseYear}
                                      status={marks.status.get(pick.mediaId)}
                                    />
                                  </span>
                                )}
                              </>
                            }
                            why={
                              <>
                                {mine !== undefined && (
                                  <>
                                    You: <Score value={mine} /> ·{" "}
                                  </>
                                )}
                                picked by {pickedBy(pick)}
                                {club.isOwner && !pick.isCurrent && (
                                  <>
                                    {" · "}
                                    <CurrentPickButton
                                      clubId={club.id}
                                      mediaId={pick.mediaId}
                                      title={pick.title}
                                    />
                                  </>
                                )}
                                {pick.canRemove && (
                                  <>
                                    {" · "}
                                    <RemovePickButton
                                      clubId={club.id}
                                      mediaId={pick.mediaId}
                                      title={pick.title}
                                      mine={pick.addedBy === viewer?.username}
                                    />
                                  </>
                                )}
                              </>
                            }
                          />
                        );
                      })}
                    </Wall>
                  )}
                  {sorted.length > limit && (
                    <ShowMore href={picksOf({ type: only, sort, show: limit + SHOW_STEP })} />
                  )}
                </section>
              )}
              {shownTab === "members" && (
                <section className="panel" aria-labelledby="members-h">
                  <SectionHead
                    title="Members"
                    id="members-h"
                    sub={pluralize(club.memberCount, "member")}
                  />
                  <ul className="rows">
                    {club.members.map((member) => (
                      <PersonRow
                        key={member.username}
                        person={member}
                        note={
                          member.username === club.owner ? `@${member.username} · Admin` : undefined
                        }
                      >
                        {member.isViewer ? (
                          <span className="chip">You</span>
                        ) : (
                          <FollowButton
                            username={member.username}
                            name={member.name}
                            followsYou={member.followsYou}
                            initiallyFollowing={member.isFollowing}
                          />
                        )}
                      </PersonRow>
                    ))}
                  </ul>
                </section>
              )}
            </div>
          </>
        ) : (
          <div className="empty">
            <p>Join this club to see its picks, discussions, and members</p>
          </div>
        )}
      </div>
    </>
  );
}
