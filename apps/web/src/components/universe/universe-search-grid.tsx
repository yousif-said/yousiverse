"use client";

import type { RouterOutputs } from "@yousiverse/api";
import Link from "next/link";
import { useState } from "react";
import { Thumb } from "@/components/media/artwork";
import { Avatar } from "@/components/ui/avatar";
import { Icon } from "@/components/ui/icon";
import { UniverseTile } from "@/components/universe/universe-tile";
import { creatorPath, tradeOf } from "@/lib/creators";
import { pluralize } from "@/lib/format";

type UniverseItem = RouterOutputs["links"]["universes"][number] & { finished: number };
type CreatorItem = RouterOutputs["creators"]["featured"][number];

export function UniverseSearchGrid({ items }: { items: UniverseItem[] }) {
  const [query, setQuery] = useState("");
  const needle = query.trim().toLowerCase();
  const shown = needle
    ? items.filter(
        (u) =>
          u.name.toLowerCase().includes(needle) ||
          (u.description ?? "").toLowerCase().includes(needle) ||
          u.titles.some((t) => t.title.toLowerCase().includes(needle)),
      )
    : items;

  return (
    <>
      <div className="pal__in searchbar mb-5">
        <Icon name="search" size="lg" />
        <input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.currentTarget.value)}
          placeholder="Search Youniverses or titles…"
          aria-label="Search Youniverses"
          autoComplete="off"
        />
      </div>
      {shown.length === 0 ? (
        <div className="empty">
          <p>No Youniverses match “{query.trim()}”</p>
        </div>
      ) : (
        <div className="tiles">
          {shown.map((universe) => (
            <UniverseTile
              key={universe.id}
              universe={universe}
              heading="h2"
              finished={universe.finished}
            />
          ))}
        </div>
      )}
    </>
  );
}

export function CreatorSearchGrid({ items }: { items: CreatorItem[] }) {
  const [query, setQuery] = useState("");
  const needle = query.trim().toLowerCase();
  const shown = needle
    ? items.filter(
        (c) =>
          c.name.toLowerCase().includes(needle) ||
          (tradeOf(c.knownFor) ?? "").toLowerCase().includes(needle),
      )
    : items;

  return (
    <>
      <div className="pal__in searchbar mb-5">
        <Icon name="search" size="lg" />
        <input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.currentTarget.value)}
          placeholder="Search creators…"
          aria-label="Search creators"
          autoComplete="off"
        />
      </div>
      {shown.length === 0 ? (
        <div className="empty">
          <p>No creators match “{query.trim()}”</p>
        </div>
      ) : (
        <ul className="creators creators--pictured">
          {shown.map((creator) => (
            <li key={`${creator.kind}:${creator.id}`}>
              <Link className="creator-card" href={creatorPath(creator.kind, creator.id)}>
                <span className="creator-card__who">
                  <Avatar
                    username={creator.name}
                    name={creator.name}
                    picture={creator.photoUrl}
                    title={creator.name}
                    size={72}
                  />
                  <span className="min-w-0">
                    <span className="row__title block">{creator.name}</span>
                    <span className="row__sub block">
                      {tradeOf(creator.knownFor) ?? "Creator"} ·{" "}
                      {pluralize(creator.titles, "title")}
                      {creator.finished > 0 && ` · ${creator.finished} finished`}
                    </span>
                  </span>
                </span>
                {creator.artwork.length > 0 && (
                  <span className="creator-card__art">
                    {creator.artwork.map((title) => (
                      <Thumb key={`${title.type}:${title.providerId}`} title={title} link={false} />
                    ))}
                  </span>
                )}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
