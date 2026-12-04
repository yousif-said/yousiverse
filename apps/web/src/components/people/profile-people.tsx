"use client";

import { keepPreviousData, useQueries, useQuery } from "@tanstack/react-query";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogFooter,
  DialogTitle,
  DialogTrigger,
} from "@yousiverse/ui/components/dialog";
import { useState } from "react";
import { FollowButton } from "@/components/follow-button";
import { ShowMore } from "@/components/ui/show-more";
import { MAX_SHOWN, PROFILE_STEP, type ProfilePeopleSide } from "@/lib/profile";
import { useTRPC } from "@/trpc/client";
import { PersonRow } from "./person-row";

const HEADINGS: Record<ProfilePeopleSide, string> = {
  followers: "Followers",
  following: "Following",
};

const EMPTY: Record<ProfilePeopleSide, string> = {
  followers: "No followers yet.",
  following: "Not following anyone yet.",
};

type Props = {
  username: string;
  side: ProfilePeopleSide;
  count: number;
  /** The signed-in person's username, so they are marked rather than offered a follow button. */
  viewer: string | null;
  /** Open from the start, when the address asked for this list (`?people=followers`). */
  initiallyOpen: boolean;
};

/** Takes `?people=` out of the address once its dialog closes, so a reload does not reopen it. */
function forgetOpenedPeople() {
  const url = new URL(window.location.href);
  if (!url.searchParams.has("people")) return;
  url.searchParams.delete("people");
  window.history.replaceState(window.history.state, "", url);
}

/**
 * One of the counts at the top of a profile, which opens who follows the person, or who they
 * follow, in a dialog over the profile.
 */
export function ProfilePeopleCount({ username, side, count, viewer, initiallyOpen }: Props) {
  const [open, setOpen] = useState(initiallyOpen);
  // A link to this list (`?people=`) on the profile already showing opens it too.
  const [lastKnown, setLastKnown] = useState(initiallyOpen);
  if (initiallyOpen !== lastKnown) {
    setLastKnown(initiallyOpen);
    setOpen(initiallyOpen);
  }

  function changeOpen(next: boolean) {
    setOpen(next);
    if (!next) forgetOpenedPeople();
  }

  return (
    <Dialog open={open} onOpenChange={changeOpen}>
      <DialogTrigger asChild>
        <button type="button">
          <b className="mono">{count.toLocaleString("en-US")}</b>{" "}
          {side === "following" ? "following" : count === 1 ? "follower" : "followers"}
        </button>
      </DialogTrigger>
      <DialogContent>
        <DialogTitle>{HEADINGS[side]}</DialogTitle>
        <PeopleList username={username} side={side} count={count} viewer={viewer} />
        <DialogFooter>
          <DialogClose asChild>
            <button type="button" className="btn btn--primary">
              Done
            </button>
          </DialogClose>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** The people themselves, `PROFILE_STEP` at a time, each with a way to follow them too. */
function PeopleList({ username, side, count, viewer }: Omit<Props, "initiallyOpen">) {
  const trpc = useTRPC();
  const [shown, setShown] = useState(PROFILE_STEP);
  const list = side === "followers" ? trpc.follows.followers : trpc.follows.following;
  // One more than is shown says whether there is more to show.
  const found = useQuery({
    ...list.queryOptions({ username, limit: shown + 1 }),
    placeholderData: keepPreviousData,
  });
  const people = found.data?.people.slice(0, shown) ?? [];

  // Asked one step at a time, so each "Show more" asks only about the people it added.
  const steps: string[][] = [];
  for (let start = 0; start < people.length; start += PROFILE_STEP) {
    steps.push(people.slice(start, start + PROFILE_STEP).map((person) => person.username));
  }
  const relations = useQueries({
    queries: steps.map((usernames) => trpc.profiles.relations.queryOptions({ usernames })),
  });

  if (found.isPending) {
    return (
      <p className="dim" role="status">
        Finding people…
      </p>
    );
  }
  if (found.isError) {
    return (
      <p className="error" role="alert">
        This list could not be loaded. Check your connection and try again.
      </p>
    );
  }
  if (people.length === 0) return <p className="dim">{EMPTY[side]}</p>;

  return (
    <>
      <ul>
        {people.map((person, index) => {
          const known = relations[Math.floor(index / PROFILE_STEP)]?.data;
          return (
            <PersonRow key={person.username} person={person}>
              {person.username === viewer ? (
                <span className="chip">You</span>
              ) : (
                known && (
                  <FollowButton
                    username={person.username}
                    name={person.name}
                    initiallyFollowing={known.following.includes(person.username)}
                    followsYou={known.followedBy.includes(person.username)}
                  />
                )
              )}
            </PersonRow>
          );
        })}
      </ul>
      {found.data.people.length > shown && shown < MAX_SHOWN && (
        <ShowMore
          onClick={() => setShown(shown + PROFILE_STEP)}
          of={{ shown: people.length, total: count }}
        />
      )}
    </>
  );
}
