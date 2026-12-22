import { alertsRouter } from "./routers/alerts";
import { availabilityRouter } from "./routers/availability";
import { calendarRouter } from "./routers/calendar";
import { catalogRouter } from "./routers/catalog";
import { clubsRouter } from "./routers/clubs";
import { creatorsRouter } from "./routers/creators";
import { discoverRouter } from "./routers/discover";
import { discussionsRouter } from "./routers/discussions";
import { feedRouter } from "./routers/feed";
import { followsRouter } from "./routers/follows";
import { homeRouter } from "./routers/home";
import { importsRouter } from "./routers/imports";
import { libraryRouter } from "./routers/library";
import { linksRouter } from "./routers/links";
import { listsRouter } from "./routers/lists";
import { mediaRouter } from "./routers/media";
import { profilesRouter } from "./routers/profiles";
import { pushRouter } from "./routers/push";
import { ratingsRouter } from "./routers/ratings";
import { reactionsRouter } from "./routers/reactions";
import { recommendRouter } from "./routers/recommend";
import { recommendationsRouter } from "./routers/recommendations";
import { reviewsRouter } from "./routers/reviews";
import { safetyRouter } from "./routers/safety";
import { subscriptionsRouter } from "./routers/subscriptions";
import { router } from "./trpc";

export const appRouter = router({
  alerts: alertsRouter,
  availability: availabilityRouter,
  calendar: calendarRouter,
  catalog: catalogRouter,
  clubs: clubsRouter,
  creators: creatorsRouter,
  discover: discoverRouter,
  discussions: discussionsRouter,
  feed: feedRouter,
  follows: followsRouter,
  home: homeRouter,
  imports: importsRouter,
  library: libraryRouter,
  links: linksRouter,
  lists: listsRouter,
  media: mediaRouter,
  profiles: profilesRouter,
  push: pushRouter,
  ratings: ratingsRouter,
  recommend: recommendRouter,
  recommendations: recommendationsRouter,
  reactions: reactionsRouter,
  reviews: reviewsRouter,
  safety: safetyRouter,
  subscriptions: subscriptionsRouter,
});

export type AppRouter = typeof appRouter;
