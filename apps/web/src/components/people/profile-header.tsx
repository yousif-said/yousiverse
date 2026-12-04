import type { RouterOutputs } from "@yousiverse/api";
import Link from "next/link";
import { FollowButton } from "@/components/follow-button";
import { PersonMenu } from "@/components/safety/person-menu";
import { CopyLinkButton } from "@/components/together/copy-link-button";
import { Avatar } from "@/components/ui/avatar";
import { Icon } from "@/components/ui/icon";
import { mediaPath } from "@/lib/media";
import { type ProfilePeopleSide, profilePath } from "@/lib/profile";
import { RelationChip, relationOf } from "./person-row";
import { ProfilePeopleCount } from "./profile-people";

type Props = {
  profile: RouterOutputs["profiles"]["get"];
  /** The signed-in person's username. */
  viewer: string | null;
  /** The list of people to open over the profile from the start, if the address asked for one. */
  open?: ProfilePeopleSide;
};

const joinedFormat = new Intl.DateTimeFormat("en-US", {
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});

/** The top of a profile: who this is, who follows whom, and the way to follow them. */
export function ProfileHeader({ profile, viewer, open }: Props) {
  const { username, pictureFrom } = profile;
  const relation = relationOf(profile.isFollowing, profile.followsYou);

  return (
    <header className="prof">
      <Avatar
        username={username}
        name={profile.name}
        picture={profile.picture}
        title={pictureFrom ? `The poster of ${pictureFrom.title}` : undefined}
      />
      <div className="min-w-0">
        <h1 className="d2 wrap-anywhere">{profile.name}</h1>
        <p className="dim" style={{ marginTop: 6 }}>
          @{username} · joined {joinedFormat.format(new Date(profile.joinedAt))}
        </p>
        {pictureFrom && (
          <p className="hint" style={{ marginTop: 4 }}>
            Picture: the poster of{" "}
            <Link className="link" href={mediaPath(pictureFrom.type, pictureFrom.providerId)}>
              <cite>{pictureFrom.title}</cite>
            </Link>
          </p>
        )}
        <div className="prof__counts">
          <ProfilePeopleCount
            username={username}
            side="followers"
            count={profile.followerCount}
            viewer={viewer}
            initiallyOpen={open === "followers"}
          />
          <ProfilePeopleCount
            username={username}
            side="following"
            count={profile.followingCount}
            viewer={viewer}
            initiallyOpen={open === "following"}
          />
          {relation && <RelationChip relation={relation} />}
        </div>
      </div>
      <div className="ph__actions">
        <CopyLinkButton path={profilePath(username)}>
          <Icon name="link" />
          Share
        </CopyLinkButton>
        {profile.isOwner ? (
          <Link className="btn btn--soft" href="/settings">
            <Icon name="pencil" />
            Edit profile
          </Link>
        ) : (
          <>
            <FollowButton
              key={username}
              username={username}
              name={profile.name}
              initiallyFollowing={profile.isFollowing}
              followsYou={profile.followsYou}
              size="default"
            />
            <PersonMenu
              username={username}
              name={profile.name}
              hasPicture={profile.picture !== null}
            />
          </>
        )}
      </div>
    </header>
  );
}
