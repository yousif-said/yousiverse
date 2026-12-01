import type { RouterOutputs } from "@yousiverse/api";
import Link from "next/link";
import { FollowButton } from "@/components/follow-button";
import { PersonMenu } from "@/components/safety/person-menu";
import { Avatar } from "@/components/ui/avatar";
import { Icon } from "@/components/ui/icon";
import type { ProfilePeopleSide } from "@/lib/profile";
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
  const { username } = profile;

  return (
    <header className="prof">
      <Avatar username={username} name={profile.name} />
      <div className="min-w-0">
        <h1 className="d2 wrap-anywhere">{profile.name}</h1>
        <p className="dim" style={{ marginTop: 6 }}>
          @{username} · joined {joinedFormat.format(new Date(profile.joinedAt))}
        </p>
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
          {profile.isFollowing && profile.followsYou ? (
            <span className="chip chip--good">
              <Icon name="check" size="sm" />
              Friends
            </span>
          ) : (
            profile.followsYou && <span className="chip">Follows you</span>
          )}
        </div>
      </div>
      <div className="ph__actions">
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
            <PersonMenu username={username} name={profile.name} />
          </>
        )}
      </div>
    </header>
  );
}
