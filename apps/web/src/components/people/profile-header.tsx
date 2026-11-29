import type { RouterOutputs } from "@yousiverse/api";
import Link from "next/link";
import { FollowButton } from "@/components/follow-button";
import { PersonMenu } from "@/components/safety/person-menu";
import { Avatar } from "@/components/ui/avatar";
import { Icon } from "@/components/ui/icon";
import { type ProfilePeopleSide, profilePath, profilePeoplePath } from "@/lib/profile";

type Props = {
  profile: RouterOutputs["profiles"]["get"];
  /** Whether anyone is signed in: a visitor is asked to sign in before following. */
  signedIn: boolean;
  /** The list of people showing under the header, if one is. Its count closes it again. */
  open?: ProfilePeopleSide;
};

const joinedFormat = new Intl.DateTimeFormat("en-US", {
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});

const counted = (count: number) => count.toLocaleString("en-US");

/** The top of a profile: who this is, who follows whom, and the way to follow them. */
export function ProfileHeader({ profile, signedIn, open }: Props) {
  const { username, followerCount, followingCount } = profile;
  const path = profilePath(username);

  return (
    <header className="prof">
      <Avatar username={username} name={profile.name} />
      <div className="min-w-0">
        <h1 className="d2 wrap-anywhere">{profile.name}</h1>
        <p className="dim" style={{ marginTop: 6 }}>
          @{username} · joined {joinedFormat.format(new Date(profile.joinedAt))}
        </p>
        <div className="prof__counts">
          <Link
            href={open === "followers" ? path : profilePeoplePath(username, "followers")}
            aria-expanded={open === "followers"}
            scroll={false}
          >
            <b>{counted(followerCount)}</b> {followerCount === 1 ? "follower" : "followers"}
          </Link>
          <Link
            href={open === "following" ? path : profilePeoplePath(username, "following")}
            aria-expanded={open === "following"}
            scroll={false}
          >
            <b>{counted(followingCount)}</b> following
          </Link>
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
          <Link className="btn btn--soft" href="/account">
            <Icon name="pencil" />
            Edit profile
          </Link>
        ) : signedIn ? (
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
        ) : (
          <p className="hint">
            <Link className="link" href={`/sign-in?next=${encodeURIComponent(path)}`}>
              Sign in
            </Link>{" "}
            to follow {profile.name}.
          </p>
        )}
      </div>
    </header>
  );
}
