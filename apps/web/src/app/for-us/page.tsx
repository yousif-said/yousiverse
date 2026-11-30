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
import { chosenFrom, MAX_FRIENDS, namesOf, wantedByLabel, withToggled } from "@/lib/for-us";
import { formatRating } from "@/lib/format";
import { requireSession } from "@/lib/session";
import { getQueryClient, trpc } from "@/trpc/server";

export const metadata: Metadata = {
  title: "For us",
  description: "What you and your friends would enjoy together, and none of you has finished.",
};

export default async function ForUsPage({ searchParams }: PageProps<"/for-us">) {
  const { with: named } = await searchParams;
  const asked = chosenFrom(named);
  await requireSession(asked.length > 0 ? `/for-us?with=${asked.join(",")}` : "/for-us");
  const friends = await getQueryClient().fetchQuery(trpc.recommendations.friends.queryOptions());
  // Anyone named in the address who is not a friend is passed over.
  const chosen = asked.filter((name) => friends.some((friend) => friend.username === name));
  const full = chosen.length >= MAX_FRIENDS;

  return (
    <div className="page">
      <PageHeader
        title="For us"
        lede="Pick the friends you are with. First what you all want, then what you might all enjoy, leaving out anything one of you has finished."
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
                href={withToggled(chosen, username)}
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
        // Keyed by the group, so choosing someone else shows the placeholder, not the old answer.
        <Suspense key={chosen.join(",")} fallback={<BecauseRowsPlaceholder />}>
          <Together chosen={chosen} />
        </Suspense>
      )}
    </div>
  );
}

/** What the group wants, then what they might like. The second can ask a provider the first time. */
async function Together({ chosen }: { chosen: string[] }) {
  const [{ wanted, suggested, incomplete }, viewer] = await Promise.all([
    getQueryClient().fetchQuery(trpc.recommendations.forUs.queryOptions({ usernames: chosen })),
    getViewer(),
  ]);
  const me = viewer?.username ?? "";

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
      {suggested.length > 0 && (
        <section className="section" aria-labelledby="suggested-h">
          <SectionHead
            title="You might all like"
            id="suggested-h"
            sub="Like the titles each of you rated 7 or higher"
          />
          <Shelf>
            {suggested.map((title) => (
              <TitleCard
                key={`${title.type}:${title.providerId}`}
                title={title}
                meta={<YearMeta title={title} />}
                why={`Like ${title.because.title}, which ${
                  title.because.username === me ? "you" : title.because.username
                } rated ${formatRating(title.because.rating)}`}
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
