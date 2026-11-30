import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { BecauseRowsPlaceholder } from "@/components/find/because-rows";
import { Shelf, TitleCard, YearMeta } from "@/components/media/title-card";
import { getViewer } from "@/components/shell/viewer";
import { Avatar } from "@/components/ui/avatar";
import { Icon } from "@/components/ui/icon";
import { PageHeader } from "@/components/ui/page-header";
import { SectionHead } from "@/components/ui/section-head";
import { TypeFilter } from "@/components/ui/type-filter";
import {
  chosenFrom,
  forUsPath,
  MAX_FRIENDS,
  namesOf,
  wantedByLabel,
  withToggled,
} from "@/lib/for-us";
import { formatRating } from "@/lib/format";
import { MEDIA_TYPES, type MediaType } from "@/lib/media";
import { requireSession } from "@/lib/session";
import { typesFrom, withTypes } from "@/lib/type-filter";
import { getQueryClient, trpc } from "@/trpc/server";

export const metadata: Metadata = {
  title: "For us",
  description: "What you and your friends would enjoy together, and none of you has finished.",
};

export default async function ForUsPage({ searchParams }: PageProps<"/for-us">) {
  const { with: named, types: typesAsked } = await searchParams;
  const asked = chosenFrom(named);
  const types = typesFrom(typesAsked);
  await requireSession(withTypes(forUsPath(asked), types));
  const friends = await getQueryClient().fetchQuery(trpc.recommendations.friends.queryOptions());
  // Anyone named in the address who is not a friend is passed over.
  const chosen = asked.filter((name) => friends.some((friend) => friend.username === name));
  const full = chosen.length >= MAX_FRIENDS;

  return (
    <div className="page">
      <PageHeader
        title="For us"
        lede="Pick the friends you are with. First what you might all enjoy, then what you all want, leaving out anything one of you has finished."
      />

      {friends.length === 0 ? (
        <div className="empty">
          For us is for you and your friends: people you follow who follow you back.{" "}
          <Link className="link" href="/people">
            Find people
          </Link>
        </div>
      ) : (
        <nav className="choose" aria-label="Who you are with">
          {friends.map(({ username, name }) => {
            const isChosen = chosen.includes(username);
            const mark = (
              <>
                <Avatar username={username} name={name} size={26} />
                {name ?? username}
                {isChosen && <Icon name="check" size="sm" />}
              </>
            );
            // Six people is the most it is worked out for, so the rest wait their turn.
            return full && !isChosen ? (
              <span key={username} className="choose__one" aria-disabled="true">
                {mark}
              </span>
            ) : (
              <Link
                key={username}
                className="choose__one"
                href={withTypes(withToggled(chosen, username), types)}
                aria-current={isChosen ? "true" : undefined}
                scroll={false}
              >
                {mark}
              </Link>
            );
          })}
        </nav>
      )}

      {friends.length > 0 && chosen.length === 0 && (
        <div className="empty section">
          Nobody is chosen yet. Choose one friend or several, up to {MAX_FRIENDS}.
        </div>
      )}
      {chosen.length > 0 && (
        <>
          <div className="section" style={{ marginTop: 22 }}>
            <TypeFilter
              offered={MEDIA_TYPES}
              chosen={types}
              hrefFor={(next) => withTypes(forUsPath(chosen), next)}
              label="Only some kinds of title"
            />
          </div>
          {/* Keyed by the question, so changing it shows the placeholder, not the old answer. */}
          <Suspense
            key={`${chosen.join(",")}/${types.join(",")}`}
            fallback={<BecauseRowsPlaceholder />}
          >
            <Together chosen={chosen} types={types} />
          </Suspense>
        </>
      )}
    </div>
  );
}

/** Whose rating a reason names: "you" for the viewer. */
const whose = (username: string, me: string) => (username === me ? "you" : username);

/** Why a title is suggested: "Like Dune, which grace rated 9", or two such titles. */
function reasonFor(because: { title: string; username: string; rating: number }[], me: string) {
  const [first, second] = because;
  if (!first) return undefined;
  if (!second) {
    return `Like ${first.title}, which ${whose(first.username, me)} rated ${formatRating(first.rating)}`;
  }
  const one = ({ title, username, rating }: typeof first) =>
    `${title} (${whose(username, me)}, ${formatRating(rating)})`;
  return `Like ${one(first)} and ${one(second)}`;
}

/** What the group might like, then what they want. The first can ask a provider the first time. */
async function Together({ chosen, types }: { chosen: string[]; types: MediaType[] }) {
  const [{ wanted, suggested, withoutFavourites, incomplete }, viewer] = await Promise.all([
    getQueryClient().fetchQuery(
      trpc.recommendations.forUs.queryOptions({ usernames: chosen, types }),
    ),
    getViewer(),
  ]);
  const me = viewer?.username ?? "";
  const unheard = namesOf(withoutFavourites.map((username) => whose(username, me)));

  if (wanted.length === 0 && suggested.length === 0) {
    return (
      <div className="empty section">
        {incomplete
          ? "Suggestions could not be loaded right now. Try again in a little while."
          : `Nothing yet for you and ${namesOf(chosen)}. It fills in as each of you adds to a want list and rates what you finish.`}
      </div>
    );
  }

  return (
    <>
      {suggested.length > 0 && (
        <section className="section" aria-labelledby="suggested-h">
          <SectionHead
            title="You might all like"
            id="suggested-h"
            sub="Best for the whole group first, from what each of you rated highest and lowest"
          />
          <Shelf>
            {suggested.map((title) => (
              <TitleCard
                key={`${title.type}:${title.providerId}`}
                title={title}
                meta={<YearMeta title={title} />}
                why={reasonFor(title.because, me)}
              />
            ))}
          </Shelf>
          {withoutFavourites.length > 0 && (
            <p className="note" style={{ marginTop: 14 }}>
              <Icon name="info" size="sm" />
              <span>
                {unheard.charAt(0).toUpperCase() + unheard.slice(1)} rated nothing
                {types.length > 0 ? " of these kinds" : ""} 7 or higher yet, so these follow the
                others' favourites, and still steer clear of what was rated low.
              </span>
            </p>
          )}
        </section>
      )}
      {wanted.length > 0 && (
        <section className="section" aria-labelledby="wanted-h">
          <SectionHead
            title="On your want lists"
            id="wanted-h"
            sub="What more of you want comes first"
          />
          <Shelf>
            {wanted.map((title) => (
              <TitleCard
                key={title.mediaId}
                title={title}
                meta={<YearMeta title={title} />}
                why={wantedByLabel(title.wantedBy, title.everyone, me)}
              />
            ))}
          </Shelf>
        </section>
      )}
      {incomplete && (
        <p role="status" className="note section">
          <Icon name="info" size="sm" />
          <span>Some suggestions could not be loaded right now. Try again in a little while.</span>
        </p>
      )}
    </>
  );
}
