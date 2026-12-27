"use client";

import { useState } from "react";
import { FollowButton } from "@/components/follow-button";
import { SectionHead } from "@/components/ui/section-head";
import { agoLabel, dayOf, midSentence } from "@/lib/days";
import { PersonRow } from "./person-row";

type Follower = {
  username: string;
  name: string;
  picture: string | null;
  at: Date | string;
  isNew: boolean;
  isFollowing: boolean;
};

type ListProps = { title: string; id: string; people: Follower[]; className?: string };

function Followers({ title, id, people, className }: ListProps) {
  return (
    <section className={className} aria-labelledby={id}>
      <SectionHead title={title} id={id} />
      <ul>
        {people.map((follower) => (
          <PersonRow
            key={follower.username}
            person={follower}
            note={`@${follower.username} · followed you ${midSentence(agoLabel(dayOf(new Date(follower.at))))}`}
            relation={follower.isFollowing ? "friends" : undefined}
          >
            <FollowButton
              username={follower.username}
              name={follower.username}
              initiallyFollowing={follower.isFollowing}
              followsYou
            />
          </PersonRow>
        ))}
      </ul>
    </section>
  );
}

/** Opening the page marks everyone as seen, so who was new when it opened is remembered here. */
export function NewFollowers({ followers }: { followers: Follower[] }) {
  const [fresh] = useState(
    () => new Set(followers.filter((follower) => follower.isNew).map((each) => each.username)),
  );
  const isFresh = (follower: Follower) => follower.isNew || fresh.has(follower.username);
  const latest = followers.filter(isFresh);
  const earlier = followers.filter((follower) => !isFresh(follower));

  return (
    <>
      {latest.length > 0 && (
        <Followers title="Since you last looked" id="followers-new" people={latest} />
      )}
      {earlier.length > 0 && (
        <Followers
          title={latest.length > 0 ? "Earlier" : "In the last 30 days"}
          id="followers-earlier"
          people={earlier}
          className={latest.length > 0 ? "section" : undefined}
        />
      )}
    </>
  );
}
