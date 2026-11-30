import { contactEmail } from "@yousiverse/api";
import type { Metadata } from "next";
import Link from "next/link";
import {
  CalendarFigure,
  ImportFigure,
  LibraryFigure,
  RatingFigure,
  SearchFigure,
  TogetherFigure,
  UniverseFigure,
  VisibilityFigure,
  WatchFigure,
} from "@/components/help/figures";
import { Logo } from "@/components/shell/logo";
import { PageHeader } from "@/components/ui/page-header";
import { getSession } from "@/lib/session";

export const metadata: Metadata = {
  title: "Help",
  description: "What Yousiverse does and how to use it, in a few short sections.",
};

type Section = {
  id: string;
  title: string;
  figure: React.ReactNode;
  body: React.ReactNode;
  /** The places in the app this section is about. */
  where: { href: string; label: string }[];
};

const SECTIONS: Section[] = [
  {
    id: "library",
    title: "Your library",
    figure: <LibraryFigure />,
    body: (
      <>
        <p>
          Everything you add sits on one of four shelves: Want, In progress, Finished, and Dropped,
          worded for each medium (Want to read, Playing, Watched). A movie is a poster, a show a
          wide screen, a game a case, and a book a book, so you can tell them apart at a glance.
        </p>
        <p>
          The Library page shows a shelf for each, which you can narrow to one medium or status and
          sort by when you last changed something, by your rating, or by name. The board shows the
          same as four columns: drag a title to another one to move it.
        </p>
        <p>
          Tick a show's episodes as you watch, or a whole season at once, and it tells you what is
          next. Home opens on whatever you are in the middle of. Lists hold any mix of titles you
          like.
        </p>
      </>
    ),
    where: [
      { href: "/library", label: "Library" },
      { href: "/lists", label: "Lists" },
    ],
  },
  {
    id: "ratings",
    title: "Rating and reviewing",
    figure: <RatingFigure />,
    body: (
      <>
        <p>
          Ratings go from 0 to 10 in quarter points, so 8.25 is a rating. Drag or click along the
          scale on a title's page, or use the arrow keys for a quarter point and Page Up or Page
          Down for a whole one. Nothing is kept until you press Save rating.
        </p>
        <p>
          Finishing and rating are one step. Rate a title and it is finished (unless you dropped
          it); mark it finished and you are asked for its rating, with room for a review if you want
          to say more. Each episode of a show can have its own rating and review, apart from the
          show's.
        </p>
        <p>
          Behind the scale is how everyone's ratings of the title spread, with marks where the
          people you follow landed.
        </p>
      </>
    ),
    where: [],
  },
  {
    id: "who-sees",
    title: "Who sees what",
    figure: <VisibilityFigure />,
    body: (
      <>
        <p>
          Only people with an account can see anything here. Each library entry, review, and list is
          shown to everyone, to your friends, or only to you. The first time you save something you
          are asked which you usually want; you can change that in Settings, and choose differently
          for any one thing.
        </p>
        <p>
          Your email address is never shown to anyone, and your subscriptions and alerts are only
          ever yours. Blocking someone from their profile hides the two of you from each other, and
          they are not told.
        </p>
      </>
    ),
    where: [
      { href: "/settings/privacy", label: "Settings: Privacy" },
      { href: "/privacy", label: "What is kept about you" },
    ],
  },
  {
    id: "watch",
    title: "Where to watch, and what it costs",
    figure: <WatchFigure />,
    body: (
      <>
        <p>
          Movie and show pages list where to stream, rent, or buy them in the US. Tick the services
          you pay for in Settings and what you can already watch comes first.
        </p>
        <p>
          Game pages list what PC stores charge, cheapest first, with the lowest price the game has
          ever had. Console and book prices are not covered yet.
        </p>
        <p>
          Waiting for something? Ask to be told when a title reaches one of your services or can be
          streamed at all, or when a game drops to a price you name. Alerts are checked every
          morning and show on the Alerts page, and by email unless you turn that off.
        </p>
      </>
    ),
    where: [
      { href: "/settings/subscriptions", label: "Settings: Subscriptions" },
      { href: "/alerts", label: "Alerts" },
    ],
  },
  {
    id: "next",
    title: "What to have next",
    figure: <CalendarFigure />,
    body: (
      <>
        <p>
          The Calendar shows the next 90 days of your library: movies and games on the day they come
          out, and shows episode by episode. Switch to the whole catalog to see everything coming,
          and put anything on your want list from there. Books are not on it, because their source
          has no release dates.
        </p>
        <p>
          For you suggests titles like the ones you rated 7 or higher. What several of your
          favourites agree on comes first, then a row for each, and anything already in your
          library is left out.
        </p>
      </>
    ),
    where: [
      { href: "/calendar", label: "Calendar" },
      { href: "/recommendations", label: "For you" },
    ],
  },
  {
    id: "youniverses",
    title: "Youniverses",
    figure: <UniverseFigure />,
    body: (
      <>
        <p>
          A story often runs across several media: the book, the film made from it, the show that
          follows, the game. A universe puts them on one map of what is based on what and what
          follows what.
        </p>
        <p>
          Each universe shows how much of it you have finished, and can put the rest on your want
          list in one go. A title's page shows the rest of its universe around it. Every link is
          checked by a person before it appears.
        </p>
      </>
    ),
    where: [{ href: "/youniverses", label: "Youniverses" }],
  },
  {
    id: "together",
    title: "Friends, clubs, and For us",
    figure: <TogetherFigure />,
    body: (
      <>
        <p>
          Follow anyone with a profile; nobody has to approve it. Two people who follow each other
          are friends. The Feed shows what the people you follow have added, rated, reviewed, and
          made lists of.
        </p>
        <p>
          A club gathers people around some kinds of titles: a book club covers only books. Members
          pick titles, see the club's average rating, and talk in discussions. A club is open to
          anyone, or invite only.
        </p>
        <p>
          For us: choose up to five friends and see what you could all enjoy, best for the whole
          group first, then what more of you want. You can keep it to some kinds of title.
        </p>
      </>
    ),
    where: [
      { href: "/people", label: "People" },
      { href: "/feed", label: "Feed" },
      { href: "/clubs", label: "Clubs" },
      { href: "/for-us", label: "For us" },
    ],
  },
  {
    id: "import",
    title: "Bring your history",
    figure: <ImportFigure />,
    body: (
      <>
        <p>
          Upload what Letterboxd, IMDb, Goodreads, or StoryGraph let you export, or give your Steam
          profile or Trakt username. Titles are matched to the catalog and added with their status,
          rating, and review.
        </p>
        <p>
          An import never changes what is already in your library. Anything it cannot match with
          confidence is listed for you to look up, rather than guessed.
        </p>
      </>
    ),
    where: [{ href: "/import", label: "Import" }],
  },
  {
    id: "around",
    title: "Getting around",
    figure: <SearchFigure />,
    body: (
      <>
        <p>
          The sidebar lists every place in the app; on a phone it opens from the menu button at the
          top. Search opens over any page with ⌘K, Ctrl K, or the / key. With nothing typed it
          offers what you are in the middle of and the places you can go.
        </p>
        <p>
          Everything works from the keyboard: Tab moves between controls, Enter or Space uses one,
          and Escape closes a menu or dialog. The menu with your name on it holds your profile,
          Settings, this guide, and the switch between night and day.
        </p>
        <p>
          Settings is where you change your name and username, who sees what you add, your
          subscriptions, the look, alert emails, the people you blocked, and your email address. It
          is also where you download everything you have put here, or delete your account.
        </p>
      </>
    ),
    where: [{ href: "/settings", label: "Settings" }],
  },
];

const STEPS = [
  {
    title: "Find something",
    text: "Press Search, or ⌘K anywhere, and type a title. Movies, shows, games, and books come back together.",
  },
  {
    title: "Put it in your library",
    text: "On its page, choose Want or In progress. You can always move it later.",
  },
  {
    title: "Rate it when you finish",
    text: "Your rating is what marks it finished. A review is up to you.",
  },
];

function Where({ places }: { places: Section["where"] }) {
  if (places.length === 0) return null;
  return (
    <p className="guide__where">
      {places.map((place) => (
        <Link key={place.href} className="chip chip--line" href={place.href}>
          {place.label}
        </Link>
      ))}
    </p>
  );
}

/**
 * What the app does and how to use it, one short section per part. Open to everyone, like the
 * privacy page, so it is static: nothing here asks the API, a provider, or anything about a
 * person, beyond whether the visitor is signed in.
 */
export default async function HelpPage() {
  const signedIn = (await getSession()) !== null;
  return (
    <div className="page">
      {!signedIn && (
        <Link className="brand" href="/" style={{ padding: 0, marginBottom: 24 }}>
          <Logo />
          <span>Yousiverse</span>
        </Link>
      )}
      <PageHeader
        title="How Yousiverse works"
        lede="Your movies, shows, games, and books in one library, with ratings, friends, and where to watch. Here is each part in a few lines, and where to find it."
      />

      <div className="set guide mt-8">
        <nav className="set__nav" aria-label="Help">
          <span className="label guide__nav-label">On this page</span>
          <a href="#start">Start here</a>
          {SECTIONS.map((section) => (
            <a key={section.id} href={`#${section.id}`}>
              {section.title}
            </a>
          ))}
        </nav>

        <div>
          <section className="set__sec" id="start" aria-labelledby="start-h">
            <h2 className="d3" id="start-h">
              Start here
            </h2>
            <ol className="steps">
              {STEPS.map((step) => (
                <li key={step.title} className="step">
                  <div>
                    <h3>{step.title}</h3>
                    <p className="dim">{step.text}</p>
                  </div>
                </li>
              ))}
            </ol>
            <p className="hint">
              Already keeping track somewhere else?{" "}
              <a className="link" href="#import">
                Bring your history with you
              </a>{" "}
              first.
            </p>
          </section>

          {SECTIONS.map((section) => (
            <section
              key={section.id}
              className="set__sec"
              id={section.id}
              aria-labelledby={`${section.id}-h`}
            >
              <div className="guide__row">
                <div className="guide__text prose">
                  <h2 className="d3" id={`${section.id}-h`} style={{ color: "var(--fg)" }}>
                    {section.title}
                  </h2>
                  {section.body}
                  <Where places={section.where} />
                </div>
                {section.figure}
              </div>
            </section>
          ))}

          <section className="set__sec" aria-labelledby="more-h">
            <h2 className="d3" id="more-h">
              Anything else
            </h2>
            <p className="prose">
              <Link className="link" href="/privacy">
                The privacy page
              </Link>{" "}
              says what is kept about you and who can see it.
              {contactEmail && (
                <>
                  {" "}
                  Questions go to{" "}
                  <a className="link" href={`mailto:${contactEmail}`}>
                    {contactEmail}
                  </a>
                  .
                </>
              )}
            </p>
            {!signedIn && (
              <p>
                <Link className="btn btn--primary" href="/">
                  Sign in to start
                </Link>
              </p>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
