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
  id: string;
  title: string;
  text?: React.ReactNode;
  figure: React.ReactNode;
  tryIt?: { href: string; label: string };
};

export const TOUR_STEPS: TourStep[] = [
  {
    id: "find",
    title: "Find anything",
    text: "Search for movies, shows, games, books, creators, or users.",
    figure: <SearchFigure />,
    tryIt: { href: "/search", label: "Search the catalog" },
  },
  {
    id: "library",
    title: "Your library",
    text: "Mark any title Want, In progress, Finished, or Didn't finish.",
    figure: <LibraryFigure />,
    tryIt: { href: "/library", label: "Open your library" },
  },
  {
    id: "rate",
    title: "Rate what you finish",
    text: "Finishing a title requires a rating. Reviews are optional.",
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
    text: "Group titles into your own lists.",
    figure: <ListFigure />,
    tryIt: { href: "/lists", label: "See your lists" },
  },
  {
    id: "youniverses",
    title: "Youniverses",
    text: "One map for every movie, show, game, and book in a franchise. Track your progress.",
    figure: <UniverseFigure />,
    tryIt: { href: "/youniverses", label: "Explore Youniverses" },
  },
  {
    id: "suggestions",
    title: "For you, and for us",
    text: (
      <>
        Get suggestions for yourself, or for you <em>and</em> your friends.
      </>
    ),
    figure: <SuggestFigure />,
    tryIt: { href: "/recommendations", label: "Open For you" },
  },
  {
    id: "together",
    title: "Friends and clubs",
    text: "Follow users to see their activity, and recommend titles to friends. Join a club to pick titles and discuss them.",
    figure: <TogetherFigure />,
    tryIt: { href: "/people", label: "Find users" },
  },
  {
    id: "who-sees",
    title: "Who sees what",
    text: "Choose who sees your library, reviews, and lists.",
    figure: <VisibilityFigure />,
    tryIt: { href: "/settings/privacy", label: "Open privacy settings" },
  },
  {
    id: "watch",
    title: "Where to watch",
    text: "See which titles are included in your subscriptions, and their prices on other services.",
    figure: <WatchFigure />,
    tryIt: { href: "/settings/subscriptions", label: "Select your subscriptions" },
  },
  {
    id: "next",
    title: "Calendar and alerts",
    text: "See upcoming releases from your library. Get alerts for streaming arrivals and price drops.",
    figure: <CalendarFigure />,
    tryIt: { href: "/calendar", label: "Open the Calendar" },
  },
];
