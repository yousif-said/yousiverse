"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Avatar } from "@/components/ui/avatar";
import { Icon } from "@/components/ui/icon";
import { type ForUsFilters, forUsPath, MAX_FRIENDS, withToggled } from "@/lib/for-us";
import type { MediaType } from "@/lib/media";
import { withTypes } from "@/lib/type-filter";

type Person = { username: string; name: string | null; picture: string | null };

type Props = {
  viewer: Person;
  friends: Person[];
  /** The friends in the group, by username. */
  chosen: string[];
  withMe: boolean;
  types: MediaType[];
  filters: ForUsFilters;
};

/** How many friends are offered before anything is typed, and how many a search shows. */
const OFFERED = 6;

/**
 * Who For us is for: the person themselves and the friends they chose, each taken out with a
 * press, and a box that finds a friend to add. Every choice is a link, so each group has its
 * own address.
 */
export function FriendPicker({ viewer, friends, chosen, withMe, types, filters }: Props) {
  const router = useRouter();
  const [typed, setTyped] = useState("");
  const full = chosen.length >= MAX_FRIENDS;
  const hrefWith = (username: string) =>
    withTypes(withToggled(chosen, username, withMe, filters), types);

  const text = typed.trim().toLowerCase();
  const others = friends.filter(({ username }) => !chosen.includes(username));
  const found = others
    .filter(
      ({ username, name }) =>
        username.toLowerCase().includes(text) || (name ?? "").toLowerCase().includes(text),
    )
    .slice(0, OFFERED);
  const first = found[0];

  return (
    <nav className="choose" aria-label="Who it is for">
      {/* The person themselves: in unless they step out, and set apart from their friends. */}
      <Link
        className="choose__one choose__one--me"
        href={withTypes(forUsPath(chosen, !withMe, filters), types)}
        aria-current={withMe ? "true" : undefined}
        scroll={false}
      >
        <Avatar username={viewer.username} name={viewer.name} picture={viewer.picture} size={26} />
        Me
        {withMe && <Icon name="check" size="sm" />}
      </Link>
      {friends
        .filter(({ username }) => chosen.includes(username))
        .map(({ username, name, picture }) => (
          <Link
            key={username}
            className="choose__one"
            href={hrefWith(username)}
            aria-current="true"
            scroll={false}
          >
            <Avatar username={username} name={name} picture={picture} size={26} />
            {name ?? username}
            <span className="sr-only">, take out</span>
            <Icon name="x" size="sm" />
          </Link>
        ))}

      {/* Six people is the most it is worked out for. */}
      {full ? (
        <p className="choose__note">You can add up to five friends.</p>
      ) : (
        others.length > 0 && (
          <div className="choose__add">
            <input
              className="input"
              type="search"
              value={typed}
              placeholder="Add a friend"
              aria-label="Add a friend"
              autoComplete="off"
              onChange={(event) => setTyped(event.target.value)}
              onKeyDown={(event) => {
                if (event.key !== "Enter" || !text || !first) return;
                setTyped("");
                router.push(hrefWith(first.username), { scroll: false });
              }}
            />
            {found.map(({ username, name, picture }) => (
              <Link
                key={username}
                className="choose__one"
                href={hrefWith(username)}
                scroll={false}
                onClick={() => setTyped("")}
              >
                <Avatar username={username} name={name} picture={picture} size={26} />
                {name ?? username}
              </Link>
            ))}
            {text && found.length === 0 && <p className="choose__note">No friends found</p>}
          </div>
        )
      )}
    </nav>
  );
}
