import { FollowButton } from "@/components/follow-button";
import { agoLabel, dayOf } from "@/lib/days";
import { PersonRow } from "./person-row";

type Follower = {
  username: string;
  name: string;
  at: Date | string;
  isNew: boolean;
  isFollowing: boolean;
};

/**
 * People who followed the viewer lately, each with the way to follow them back, which makes
 * the two friends.
 */
export function NewFollowers({ followers }: { followers: Follower[] }) {
  return (
    <ul>
      {followers.map((follower) => (
        <PersonRow
          key={follower.username}
          person={follower}
          note={`@${follower.username} · followed you ${agoLabel(dayOf(new Date(follower.at))).toLowerCase()}${
            follower.isFollowing ? " · Friends" : ""
          }`}
        >
          <FollowButton
            username={follower.username}
            name={follower.name}
            initiallyFollowing={follower.isFollowing}
            followsYou
          />
        </PersonRow>
      ))}
    </ul>
  );
}
