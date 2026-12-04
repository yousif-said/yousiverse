import {
  CalendarFigure,
  ImportFigure,
  LibraryFigure,
  ListFigure,
  RatingFigure,
  SearchFigure,
  SuggestFigure,
  TogetherFigure,
  UniverseFigure,
  VisibilityFigure,
  WatchFigure,
} from "@/components/help/figures";

export type TourStep = {
  /** Also the step's address on the Help page (`/help#<id>`). */
  id: string;
  title: string;
  /** One or two short sentences. */
  text: string;
  figure: React.ReactNode;
  /** The page where the step can be tried out, when one page is the place for it. */
  tryIt?: { href: string; label: string };
};

/**
 * Help, as one tour of the app: the same steps open over Home the first time, from Help in the
 * profile menu, and as the Help page. Keep them static and true: nothing here may ask the API or
 * name a person.
 */
export const TOUR_STEPS: TourStep[] = [
  {
    id: "find",
    title: "Find anything",
    text: "Search titles, creators, people, lists, and clubs. Press ⌘K or Ctrl K on any page.",
    figure: <SearchFigure />,
    tryIt: { href: "/search", label: "Search the catalog" },
  },
  {
    id: "library",
    title: "Your library",
    text: "Mark every title Want, In progress, Finished, or Didn't finish. This is your personal collection.",
    figure: <LibraryFigure />,
    tryIt: { href: "/library", label: "Open your library" },
  },
  {
    id: "rate",
    title: "Rate what you finish",
    text: "Rate from 0 to 10. Saving a rating marks the title finished.",
    figure: <RatingFigure />,
  },
  {
    id: "import",
    title: "Transfer your history",
    text: "Import your history from other services. Nothing in your library gets overwritten.",
    figure: <ImportFigure />,
    tryIt: { href: "/import", label: "Import your history" },
  },
  {
    id: "lists",
    title: "Lists",
    text: "Collect titles for any reason you like, and choose who can see each list.",
    figure: <ListFigure />,
    tryIt: { href: "/lists", label: "See your lists" },
  },
  {
    id: "youniverses",
    title: "Youniverses",
    text: "See every book, film, show, and game of one story on one map, with your own progress through it.",
    figure: <UniverseFigure />,
    tryIt: { href: "/youniverses", label: "Explore Youniverses" },
  },
  {
    id: "suggestions",
    title: "For you, and for us",
    text: "For you suggests what to try next. For us finds what you and your friends would all enjoy.",
    figure: <SuggestFigure />,
    tryIt: { href: "/recommendations", label: "Open For you" },
  },
  {
    id: "together",
    title: "Friends and clubs",
    text: "Follow people to see what they are into. Join clubs to pick titles and talk about them.",
    figure: <TogetherFigure />,
    tryIt: { href: "/people", label: "Find people" },
  },
  {
    id: "who-sees",
    title: "Who sees what",
    text: "Share with everyone, only friends, or nobody.",
    figure: <VisibilityFigure />,
    tryIt: { href: "/settings/privacy", label: "Open privacy settings" },
  },
  {
    id: "watch",
    title: "Where to watch",
    text: "Select your subscriptions to see what's available.",
    figure: <WatchFigure />,
    tryIt: { href: "/settings/subscriptions", label: "Choose your services" },
  },
  {
    id: "next",
    title: "Calendar and alerts",
    text: "See upcoming releases from your library. Get alerts for streaming arrivals and price drops.",
    figure: <CalendarFigure />,
    tryIt: { href: "/calendar", label: "Open the Calendar" },
  },
];
