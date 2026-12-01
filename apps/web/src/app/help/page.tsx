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
  /** One sentence on what this part is for. */
  lead: string;
  /** A few short things worth knowing, each a line. */
  points: string[];
  /** The places in the app this section is about. */
  where: { href: string; label: string }[];
};

const SECTIONS: Section[] = [
  {
    id: "library",
    title: "Your library",
    figure: <LibraryFigure />,
    lead: "Everything you add sits on one of four shelves: Want, In progress, Finished, and Dropped.",
    points: [
      "Narrow it to one medium or status, or drag titles between columns on the board.",
      "Tick a show's episodes, or a whole season, and it tells you what is next.",
      "Lists hold any mix of titles you like.",
    ],
    where: [
      { href: "/library", label: "Library" },
      { href: "/lists", label: "Lists" },
    ],
  },
  {
    id: "ratings",
    title: "Rating and reviewing",
    figure: <RatingFigure />,
    lead: "Ratings go from 0 to 10 in quarter points, and nothing is kept until you press Save.",
    points: [
      "Rating a title marks it finished; finishing one asks for its rating.",
      "Each episode can have its own rating, straight from the season's list.",
      "Behind the scale is how everyone rated it, with the people you follow marked.",
    ],
    where: [],
  },
  {
    id: "who-sees",
    title: "Who sees what",
    figure: <VisibilityFigure />,
    lead: "Each thing you add is shown to everyone with an account, to your friends, or only to you.",
    points: [
      "You choose your usual setting once, and can change any one thing.",
      "Your email address, subscriptions, and alerts are only ever yours.",
      "Blocking someone hides the two of you from each other.",
    ],
    where: [
      { href: "/settings/privacy", label: "Settings: Privacy" },
      { href: "/privacy", label: "What is kept about you" },
    ],
  },
  {
    id: "watch",
    title: "Where to watch, and what it costs",
    figure: <WatchFigure />,
    lead: "Movie and show pages list where to stream, rent, or buy them in the US; game pages list PC store prices.",
    points: [
      "Tick the services you pay for, and what you can already watch comes first.",
      "Ask to be told when something reaches your services or drops to your price.",
    ],
    where: [
      { href: "/settings/subscriptions", label: "Settings: Subscriptions" },
      { href: "/alerts", label: "Alerts" },
    ],
  },
  {
    id: "next",
    title: "What to have next",
    figure: <CalendarFigure />,
    lead: "The Calendar shows what is coming out from your library, and For you what you might like.",
    points: [
      "Movies and games land on their day, shows episode by episode.",
      "For you starts from what you rated 7 or higher; what several favourites agree on comes first.",
    ],
    where: [
      { href: "/calendar", label: "Calendar" },
      { href: "/recommendations", label: "For you" },
    ],
  },
  {
    id: "youniverses",
    title: "Youniverses",
    figure: <UniverseFigure />,
    lead: "A universe puts a story's books, films, shows, and games on one map, in release order.",
    points: [
      "See how much of it you have finished, and want the rest in one go.",
      "Every link is checked by a person before it appears.",
    ],
    where: [{ href: "/youniverses", label: "Youniverses" }],
  },
  {
    id: "together",
    title: "Friends, clubs, and For us",
    figure: <TogetherFigure />,
    lead: "Follow anyone; two people who follow each other are friends.",
    points: [
      "Clubs gather people around some kinds of titles, with picks and discussions.",
      "For us finds what you and up to five friends could all enjoy.",
    ],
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
    lead: "Bring in Letterboxd, IMDb, Goodreads, StoryGraph, Steam, or Trakt.",
    points: [
      "Nothing already in your library is changed.",
      "What cannot be matched with confidence is listed, not guessed.",
    ],
    where: [{ href: "/import", label: "Import" }],
  },
  {
    id: "around",
    title: "Getting around",
    figure: <SearchFigure />,
    lead: "Search opens over any page with ⌘K, Ctrl K, or /.",
    points: [
      "Everything works from the keyboard: Tab, Enter, and Escape.",
      "Your name's menu holds your profile, Settings, this guide, and night or day.",
      "Settings is also where you download everything or delete your account.",
    ],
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
        lede="Your movies, shows, games, and books in one library, with ratings, friends, and where to watch."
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
                  <p>{section.lead}</p>
                  <ul className="guide__points">
                    {section.points.map((point) => (
                      <li key={point}>{point}</li>
                    ))}
                  </ul>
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
