# Yousiverse

Yousiverse is a web app (mobile later) for cataloging movies, TV shows, video games, and books in one place: a personal library, ratings, reviews, lists, social features, and where-to-watch/buy info.

- **Product scope:** see `PRODUCT.md`. It is the source of truth for what is built and what is planned.
- **Market:** US only for now (pricing, availability, and regional data).

## Keeping PRODUCT.md current

When a feature ships, move it from "Future features" to "In the app" in `PRODUCT.md` in the same PR. If a feature's scope changes during implementation, update its entry.

## Tech stack

Do not swap out or add to the core stack without asking first.

### Core (use from day one)

| Area                      | Choice                                                                                  |
| ------------------------- | --------------------------------------------------------------------------------------- |
| Language                  | TypeScript (strict) everywhere                                                          |
| Package manager / scripts | Bun (installs and script running; the app itself runs on Node, locally and on Vercel)   |
| Monorepo                  | Bun workspaces + Turborepo                                                              |
| Web framework             | Next.js 16 (App Router, React Server Components)                                        |
| Styling / UI              | Tailwind CSS v4 + shadcn/ui                                                             |
| API                       | tRPC, defined in `packages/api`, mounted as a route in the Next.js app                  |
| Validation                | Zod (API inputs, forms, env vars, external API responses)                               |
| Database                  | Postgres: Docker locally, Neon for preview and production                               |
| ORM                       | Drizzle ORM + drizzle-kit migrations                                                    |
| Auth                      | Better Auth (Google, emailed sign-in link; Apple later) stored in our own Postgres      |
| Email                     | Resend, called over HTTP from `packages/integrations/resend`; plain HTML emails         |
| Background jobs           | Inngest, defined in `packages/api/src/jobs.ts` and served at `/api/inngest`             |
| Lint / format             | Biome                                                                                   |
| Tests                     | Vitest (unit/integration), Playwright (end-to-end)                                      |
| Shared cache              | Upstash Redis (`packages/api/src/shared-cache.ts`); optional, off without its keys      |
| Uploaded pictures         | Vercel Blob (`packages/api/src/pictures.ts`); optional, uploads off without its token   |
| Error reports             | Sentry (`@sentry/nextjs`): errors only, no session replay, no tracing, no personal data |
| CI                        | GitHub Actions: typecheck, lint, test on every PR                                       |
| Hosting                   | Vercel (preview deploy per PR)                                                          |
| Phone app                 | Expo (SDK 58) + Expo Router in `apps/mobile`: iOS only, a second interface to the API   |

### Planned additions (add only when the first feature that needs them is built)

| Tool        | Add when                                                                             |
| ----------- | ------------------------------------------------------------------------------------ |
| React Email | Only if emails outgrow the plain layout in `packages/email`                          |
| PostHog     | Only once there are enough people using the app for usage patterns to mean something |
| Hono        | Only if the API ever needs to run outside Next.js                                    |

### External data sources

| Data                                     | Source                                       |
| ---------------------------------------- | -------------------------------------------- |
| Movies, TV (incl. seasons/episodes)      | TMDB                                         |
| Video games                              | IGDB (via Twitch developer credentials)      |
| Books                                    | Open Library, Google Books                   |
| Streaming availability + rent/buy prices | Watchmode                                    |
| PC game prices / historical lows         | IsThereAnyDeal                               |
| Franchise link suggestions               | Wikidata (suggestions only; see Conventions) |

Wrap every external API in its own module under `packages/integrations/<provider>` with typed, Zod-validated responses. Never call providers directly from UI code. Cache responses and respect each provider's rate limits and attribution requirements.

## CI/CD

- **Pull requests:** GitHub Actions runs typecheck, Biome lint, Vitest, and Playwright on every PR. All must pass before merging: the `check` job and all three `e2e` jobs (the Playwright tests are split across three machines that run at once, `--shard`). GitHub does not enforce this on the current plan, so check before merging. Check the Vercel preview too: it reports as a commit status, separate from the Actions check run, and a PR whose preview failed must not be merged.
- **Preview deploys:** Vercel builds every PR to its own preview URL. Each preview uses its own Neon database branch (Neon's Vercel integration), never the production database. Neon's free plan allows 10 branches per project, and a preview fails at "Provisioning Integrations" once they run out, so branches of merged PRs have to be deleted (automatic deletion is a setting of the Neon integration).
- **Production:** merging to `main` deploys to production automatically. No manual deploy steps.
- **Migrations:** Drizzle migrations run automatically as part of every deploy (preview and production) before the new code serves traffic. Migrations must be backward compatible with the previously deployed code (add columns before using them; remove in a later deploy).
- **Caching:** use Turborepo remote caching on Vercel so CI and builds skip unchanged packages.
- **Rollback:** use Vercel's instant rollback for a bad deploy; fix forward with a new migration rather than editing an applied one.

## Repo layout (target)

```
apps/
  web/              Next.js app
  mobile/           Expo app for iPhone
packages/
  api/              tRPC routers and business logic
  db/               Drizzle schema, migrations, seed scripts
  auth/             Better Auth config
  email/            Email layout, sending, and the limits on how many go out
  integrations/     External API clients (tmdb, igdb, open-library, watchmode, itad, steam, trakt, wikidata, resend)
  ui/               Shared UI components (shadcn/ui based)
  config/           Shared tsconfig
```

## Conventions

- Prefer React Server Components; add `"use client"` only where interactivity requires it.
- Business logic lives in `packages/api`, not in React components or route files.
- Validate all environment variables at startup with Zod. Keep `.env.example` up to date whenever a new variable is added. Never commit secrets.
- Database changes always go through Drizzle migrations; never edit the database by hand.
- **Ratings:** 0 to 10 in 0.25 steps. Store as an integer 0 to 40 (quarter points); convert only for display (`formatRating`). A rating or review is about a whole title or one episode; `packages/api/src/targets.ts` defines that choice.
- **Media model:** one shared `media` concept with a `type` (movie, tv, game, book) plus type-specific detail tables. TV has seasons and episodes as first-class records so episodes can be rated/reviewed.
- **Franchise links are typed edges** (adaptation_of, sequel_of, same_franchise) between any two media items. A link is only visible in the app once it is verified: `media_links` holds verified links and nothing else, and suggestions from Wikidata wait in `link_suggestions` until a reviewer approves them. Never show a suggestion outside the review page.
- **Owner and reviewers:** the owner is whoever signs in with an address in `ADMIN_EMAILS` (`isOwner`); it is never stored in the database. The owner chooses reviewers (`profiles.role`). Anything a reviewer may do uses `adminProcedure`, anything only the owner may do uses `ownerProcedure`, and their pages, under `/admin`, answer "not found" to everyone else.
- **Privacy:** reviews, lists, and libraries carry an explicit visibility: public (the default, meaning everyone with an account), friends, or private. `/privacy` describes what is kept and who sees it; update it in the same PR when that changes. Every query that returns user content must respect it, using the helpers in `packages/api/src/visibility.ts`. Those helpers also hide two people from each other once either has blocked the other, and `requireProfileOwner` finds nobody across a block, so a query that goes through them needs nothing more. On their own profile a person sees all of their own content, private included, and "Public view" (`?view=others`, `asOthers` on the profile queries) shows them only what everyone sees; `asOthers` changes nothing for anyone else. Add tests for visibility rules.
- **Library statuses:** want, in_progress, finished, dropped (shown as "Didn't finish").
- **Finishing and rating are one act.** `library.save` refuses "finished" without a rating (sent along, or given before), and `ratings.save` makes a title finished unless it is dropped; rating an episode marks it watched. A review does the same and needs a rating (`reviews.save`, sent along or given before), so a finished title's rating, or a reviewed one's, cannot be removed. `library.remove` and `setWatched` take the rating and the review too, and refuse (CONFLICT) to delete a review unless told to: in the browser go through `removing()` (`lib/removing.ts`), which asks. Ticking an episode or a season watched never asks for a rating. Imports write finished entries directly and are exempt. In the interface nothing a person sets by moving something is stored until they press Save: the rating dial and the finish dialog (`FinishDialog`) both wait for their button.
- **Usual visibility:** `profiles.defaultVisibility` is what a new library entry, review, or list gets when none is given (`usualVisibility` in `packages/api/src/saving.ts`). It is null until the person's first save, when the interface asks once: call `beforeFirstSave()` (`components/ui/first-save.tsx`) before any mutation that can add something of theirs without a visibility control of its own.
- **Names shown to others:** everyone gives a first name and chooses a username at the welcome step, before any page is shown (`needsSetup` in `home.shell`). Credit user content to the username in `profiles`, and select `shownName` and `shownPicture` (`packages/api/src/people.ts`) beside it so `Avatar` can draw the person's picture, or their initials. Never show an email address. A person whose account is gone is shown as "A Yousiverse member" (`MemberName`). Profiles live at `/u/<username>`.
- **Search:** the palette (the sidebar's search, ⌘K) finds titles, creators, users, lists, clubs, and Youniverses at once, and never lists the app's own pages. No row is selected until an arrow key or the pointer selects one, so Enter opens `/search`; the row under the box leads to every title, creator, or user. It asks each title source in a request of its own (`ALONE` in `trpc/client.tsx`), so the quick ones never wait for books, and puts the answers in one order by their `score` (`titlesTogether`). Lists and clubs come from `lists.search` and `clubs.search`, which return only what the viewer may see. The search page at `/search` searches one of three things, never mixed: Titles (with the medium tabs), Creators (`?type=creators`), or Users, which is the People page (`/people?q=`; `/feed` redirects there).
- **Words for people:** someone with an account is a "user" in everything the interface says, except the sidebar item and its page, which stay "People". Someone who makes titles is a "creator".
- **Creators** are the people who make titles (directors, actors, authors), at `/creators/person/<TMDB id>` and `/creators/author/<name>`. They are never called "people" or "users" in the interface. They come back with a title search (`creators` in `catalog.search`), so naming them costs no request; opening a person's page costs one TMDB request, and nothing on it is stored until a title is opened. A creator's row always says what they do (`creatorLine`) and shows their TMDB picture where there is one.
- **Search order** is ours, not the provider's: `ranked` in `packages/api/src/catalog/search.ts` gives every result one `score`, seven parts how closely its name answers what was typed (`closeness`: the name itself, the same letters spaced differently, a name that goes on, a slip or two of the keys; a title's `otherNames` count for a little less) and three parts how well known it is. Each provider counts fame on its own scale (TMDB votes, IGDB rating count, Open Library readers), so `WELL_KNOWN` sets what "known to nearly everyone" is for each medium. A well-known title with the name exactly is never passed by a longer name.
- **Search that finds nothing close** (`searchThoroughly`) asks the provider again with a long word cut short (`shortened`), at most twice, each provider in its own way (`loosely`), and only then; a search that named a creator is not asked again. `storedTitlesLike` looks through the titles the app holds with Postgres trigrams (`pg_trgm`, `media_title_trgm_idx`), which costs no provider anything. `folded` keeps one of each book. `askedOnce` keeps a provider's answer for an hour in the server's memory and in the shared cache, so the page's movie and TV sections share one TMDB request. Tests call `forgetSearches()` between cases, and `search-quality.test.ts` holds the searches that must keep working: add one there, and its requests to `SEARCHES` in the `record` script, whenever a search is found that fails.
- **Genres:** `media.genres` keeps each provider's own words. `packages/api/src/genres.ts` reads them as one shared list (`GENRES`, each with the words every medium's provider uses for it): `genresOf` for a title, `holdsGenre` to filter a query, `providerWord` to ask a provider for a genre. The API returns genre names and takes slugs (`genreSlug`, `genreInput`, which refuses a slug it does not know). Every page that filters by genre uses the one `GenreFilter` (`components/ui/genre-filter.tsx`), a menu of links on `?genre=`, offering only the genres present; a page checks the slug in its address before passing it on.
- **Discover** (`/discover`) is the same for everyone: Trending, New, Coming soon, and Acclaimed, by medium and by genre (`packages/api/src/discover/shelves.ts`). A shelf is stored in `discover_titles` as the provider described it, never as `media` rows, and kept a day. The daily job (`refreshDiscover`) refreshes the fifteen shelves without a genre; a genre's shelf is fetched the first time someone asks for it that day. Books have no Coming soon.
- **Suggestions:** "More like this" on a title's page (`recommendations.like`) is asked for by the browser after the page shows, so a title page never waits for a provider. A suggestion a person hides (`HideSuggestion`, `hidden_suggestions`) is left out of `forYou`, Home's picks, and their `forUs`, and is listed with Restore at `/recommendations/hidden`; nobody else sees it. For you's "In other media" row comes from verified `media_links` only, never from guessing across media.
- **Books in English:** Open Library files a translated work under its original title and author, in their own script. `inEnglish` (`packages/integrations/src/open-library/text.ts`) shows the English edition's title and the author's usual Latin spelling instead; every request for books sends `ENGLISH` and asks for the edition fields.
- **Profile pictures** are initials, one of the app's drawings (`DRAWINGS` in `packages/api/src/drawings.ts`, drawn in `components/people/drawn-avatars.tsx`: genre types only, never anyone's character), the poster of a title in the person's library, or an upload. A picture is public, like a username. Uploads go through `profiles.uploadPicture` (server-side, type read from the bytes, 2 MB at most) to Vercel Blob under a random name, and the old blob is deleted whenever it stops being shown (`setPicture` and `forgetUpload` in `pictures.ts`). Anyone can report a picture; a reviewer's `removePicture` puts the person back to initials.
- **Spoilers:** `reviews.spoiler` is the author's mark. Every query that returns a review's words selects `kept: spoilerKeptFrom(viewerId)` (`packages/api/src/spoilers.ts`) beside them: true until the viewer has finished the title (watched the episode), never for the author. The interface draws the words through `Spoiler` (`components/title/spoiler.tsx`), which waits for "Show spoilers". It is a courtesy, not access control: the words are sent either way.
- **Replies** (`review_replies`) are one level under a review. Reading and writing go through `requireReadableReview` in `routers/reviews.ts` (the author, or anyone `visibleToOthers` lets in), and every list of replies adds `notBlocked` on the reply's writer. Its writer or the review's author can delete one; anyone else can report it (`reports.subject = "reply"`).
- **Recommending to a friend** (`title_recommendations`, `routers/recommend.ts`): friends only, checked on the server with `friendsOf`; once per friend and title; the friend alone sees it, and can dismiss it. Never confuse it with `recommendations`, which is what the app works out.
- **Notifications** are not a table. Each kind keeps its own "seen" mark (`alerts.seenAt`, `follows.seenAt`, `profiles.clubPostsSeenAt` for club posts and new current picks, `title_recommendations.seenAt`, `review_replies.seenAt`), `home.shell` counts what is unseen, and the Notifications page marks a tab's kind as seen when it is shown (`MarkSeen`). A new kind needs all three, plus Home's block and the iPhone screen.
- **Following:** anyone can follow anyone who has a username, with no approval. Two people who follow each other are friends. Who follows whom is public.
- **Imports** never overwrite: an existing library entry, rating, or review is kept. A row is added only when it matches one title with confidence; otherwise it is reported as not found. Rows are matched a few per request, driven by the open import page, so no request runs long.
- **Clubs:** each club has an allowlist of media types; club views and queries must filter to it. An invite-only club answers "not found" to anyone who is not a member and does not hold its invite code. Everything inside a club (picks, discussions) goes through `requireVisibleClub` to read and `requireMembership` to write. A member's invitation to a friend (`club_invites`) opens an invite-only club exactly as far as its invite link does: enough to decide, never its picks, discussions, or members. The person who runs a club is its "admin" in the interface and `ownerId` in the code. A club's current pick (`clubs.currentPickId`) is set only by its admin (`setCurrentPick`); `currentPick` shows a member's own rating only where `visibleToOthers` lets the viewer see that member's library entry, while the average covers every member, as it does for all picks.
- **Lists** may name media types (`lists.mediaTypes`); empty means any. Adding goes through `requireCovered`, in `lists.ts` and `clubs.ts` alike.
- **Adding from a search result** (`lists.addFound`, `clubs.addFoundPick`) takes a provider id, checks the kind is allowed before anything else, and only then stores the title with `ensureImported`.
- **Signing in by email:** one email carries a link and a six-digit code (`packages/auth`); either works once. The code is typed on the page that asked, so a mail scanner that opens the link does not lock the person out. Codes are never sent on their own.
- **Finish dates:** `library_entries.finishedAt` is set when a title becomes finished, kept while it stays finished, cleared when it does not, and brought over by imports where the source has a date. Nothing in the interface shows it yet.
- **Email** always goes through `sendEmail` in `packages/email`, which records each one before sending it and enforces the limits (three sign-in links to an address in 15 minutes; 95 emails a day, of which alerts may use 60). An email a job might send again on a retry is given an `idempotencyKey` that is the same each time. Better Auth also limits one visitor (IP address) to ten sign-in link requests an hour, counted in `rate_limits`. Build the message with `renderEmail`, which escapes everything it is given. On a developer's machine and in tests nothing is emailed: sign-in links are printed to the terminal. Vercel previews are production builds, so they send real email and spend the same daily allowance.
- **Background jobs** are plain functions in `packages/api` that take a step runner (see `alerts/check.ts`), wrapped by a thin Inngest function in `jobs.ts`, so they can be tested without Inngest. Keep each step short, give it a name that is the same on every replay, and return only counts and catalog ids from it: Inngest stores what steps return, so nothing about a person may go there.
- **Calendar dates** are US calendar days (`usToday` in `packages/api/src/calendar/dates.ts`), never the server's own date. The daily calendar job refreshes only titles in someone's library whose dates could still change, within `TITLES_PER_RUN`.
- **Alerts** fire once. The daily job is the only thing that spends provider requests on titles nobody opened, and it keeps to a daily budget (`STREAMING_REFRESHES_PER_RUN`); never add another path that refreshes availability in bulk.
- UI follows the design system in `apps/web/CLAUDE.md`. Support night and day and keyboard navigation from the start.
- Write or update tests with every feature. Use Playwright for critical user flows (sign-in, adding to library, rating, reviewing).

### Design system and database schema

The design system is in `apps/web/CLAUDE.md`, the schema rules are in `packages/db/CLAUDE.md`, and the phone app's rules are in `apps/mobile/CLAUDE.md`. Read the one for the folder you are changing before you change it.

### Errors

- `packages/integrations` throws only `ProviderError`, with a `kind` (`not_found`, `rate_limited`, `unavailable`, `invalid_response`). Its messages must never include credentials or full provider URLs.
- `packages/api` throws `TRPCError` with an accurate code. `publicProcedure` already converts a `ProviderError` into the matching code, so routers do not catch provider errors just to rethrow them.
- A page built around one record wraps its query in `orNotFound` (`apps/web/src/trpc/server.ts`). Anything else reaches the nearest `error.tsx`.
- **Error reports** go to Sentry, set up in one place (`apps/web/src/lib/error-reports.ts`; the browser loads the SDK only once the page is idle, so report through `reportError` in `lib/report-error.ts` and never import `@sentry/nextjs` in a client component): errors only, with no cookies, headers, bodies, address parameters, or user details, and nothing at all unless `NEXT_PUBLIC_SENTRY_DSN` is set, so never from a developer's machine, tests, or CI. Server rendering reports through `onRequestError`, the two error pages report what reaches them, and the tRPC handler reports only faults (`isFault`: an INTERNAL_SERVER_ERROR), never a refusal the API meant. Never attach a procedure's input, a person's id, or anything they wrote to a report. If what is sent changes, update `/privacy` in the same PR.
- Never swallow an error. When the app carries on with less (an out-of-date copy, search missing one provider), log the cause and tell the user what is missing.
- Messages shown to users say what happened and what to do next, in plain words. Never show a provider's raw error text.

### Provider data

- **Fetch on demand.** Search goes straight to the provider. An item is saved to Postgres the first time someone opens its page, and that stored copy is what the app reads from then on. Do not bulk-import provider catalogs.
- **An account is needed for everything.** Someone who is not signed in can open the front door (`/` and `/sign-in`), `/privacy`, `/credits` (every provider's credit), `/help` (the app's tour, one step at a time, from `components/tour/steps.tsx`, the same steps the tour dialog shows: static, no API calls, no provider calls, nothing about any person; keep it true when a feature changes), and the unsubscribe link from an alert email, and nothing else. Old `/account` addresses redirect to `/settings` (`next.config.ts`). Every page calls `requireSession` or fetches its record through `orNotFound` before anything else (a query run beside it in a `Promise.all` could refuse first and show an error instead); both send them to sign in and back; add a new page to `INSIDE` in `e2e/wall.spec.ts`. Every procedure is a `protectedProcedure` except the three named in `packages/api/test/signed-out.test.ts`: `alerts.unsubscribe`, `home.wall` (the door's artwork), and `catalog.preview` (a stored title's name and artwork, so a shared link still shows a preview from the sign-in page). Never add another public procedure without asking, and never one that calls a provider, adds a catalog row, or returns anything a person wrote.
- **Refresh:** a stored item older than 7 days is fetched again the next time it is opened: its page is served from the stored copy at once and the refresh runs after the response (`later` on the tRPC context, Next's `after`), one at a time per title. If the provider is down, keep the stored copy. Only a title never fetched before waits for its provider.
- **Release dates** are US dates: a movie's earliest US theatrical release (TMDB `release_dates`), a game's earliest full release in North America or worldwide (IGDB `release_dates`), each falling back to the provider's first date anywhere. The year shown stays the first release anywhere, as search gives it.
- **Updates happen in place.** A refresh never deletes seasons or episodes, because ratings and reviews attach to them.
- **URLs** use the provider's id: `/movies/<id>`, `/tv/<id>`, `/games/<id>`, `/books/<id>`. Seasons and episodes go by number under their show: `/tv/<id>/seasons/<n>/episodes/<n>`.
- **Tests never call a provider.** With `PROVIDER_FIXTURES=true` (set by the Vitest and Playwright configs), requests are answered from recorded responses in `packages/integrations/src/fixtures`. To cover a new request, add it to `packages/integrations/scripts/record.ts` and run the `record` script.
- **Availability and prices** (Watchmode for movies and TV, IsThereAnyDeal for PC games) are fetched the first time a title's page asks for them and kept for 7 days, like catalog data. Watchmode allows 2,500 requests a month, so never fetch offers for titles nobody opened. Prices are stored in cents.
- **Similar titles** (TMDB recommendations blended with TMDB similar titles, leaving out the little-rated and poorly rated; IGDB similar games; an author's other books from Open Library) are fetched for a title the first time a recommendation needs them and kept for 30 days in `similar_titles`. They are stored as the provider described them, genres included, not as `media` rows, so suggesting a title does not add it to the catalog.
- **Wikidata's query service is slow and fails now and then.** Ask it about one title per request, give it a longer timeout, and let the caller retry. Its data is public domain (CC0) and only ever feeds suggestions, so it needs no footer credit.
- **Attribution:** every provider whose data is shown is credited on `/credits`, in the wording its terms require, and the footer of every page links to it. Watchmode and IsThereAnyDeal are also credited inside the panels that show their data, as their terms ask.

## Budgets

Every allowance that runs out, where it is enforced, and what spends it. Check this before adding anything that calls a provider or sends email.

| Allowance                 | Limit                                               | Enforced in                                                                                         | Spent by                                                                                                                                                                                                                                                                                                                                                                                   |
| ------------------------- | --------------------------------------------------- | --------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Watchmode requests        | 2,500 a month                                       | `STREAMING_REFRESHES_PER_RUN` (60 a day) in `alerts/run.ts`; 7-day reuse in `availability/check.ts` | The daily alert job (up to about 1,800 a month); a signed-in person opening a movie or show whose offers are over a week old                                                                                                                                                                                                                                                               |
| IsThereAnyDeal requests   | Not published; kept low                             | `GAME_REFRESHES_PER_RUN` (100 a day); 7-day reuse                                                   | The daily alert job; a signed-in person opening a game                                                                                                                                                                                                                                                                                                                                     |
| TMDB, IGDB, Open Library  | Per-second rate limits                              | 7-day reuse in `catalog/import.ts`; `TITLES_PER_RUN` (150 a day) in `calendar/refresh.ts`           | Search (answers reused for an hour; up to two more requests to a provider that found nothing close), a creator's page, and first opens by signed-in people; the daily calendar job; the daily Discover job (fifteen shelves, about twenty requests) and a genre's shelves the first time each is asked for in a day; similar titles, once a title a month; imports, a few rows per request |
| Wikidata                  | Slow, fails now and then                            | One title per request, reviewers only                                                               | The link review page                                                                                                                                                                                                                                                                                                                                                                       |
| Emails (Resend free plan) | 100 a day; the app stops at 95, alerts at 60        | `packages/email/src/send.ts`                                                                        | Sign-in links; the daily alert job. Previews share the allowance                                                                                                                                                                                                                                                                                                                           |
| Sign-in links             | 3 per address in 15 minutes; 10 per visitor an hour | `send.ts`; Better Auth `rateLimit` in `packages/auth`                                               | The sign-in form                                                                                                                                                                                                                                                                                                                                                                           |
| Neon preview branches     | 10 per project                                      | By hand: delete branches of merged PRs                                                              | Every open PR's preview                                                                                                                                                                                                                                                                                                                                                                    |
| Changes per person        | 120 a minute                                        | `protectedProcedure` in `packages/api/src/trpc.ts`, counted in Upstash; off without it              | Every mutation by a signed-in person. Reads are not counted                                                                                                                                                                                                                                                                                                                                |
| Alerts per person         | 100                                                 | `routers/alerts.ts`                                                                                 | Setting an alert                                                                                                                                                                                                                                                                                                                                                                           |
| Vercel Blob               | Vercel plan's storage and operations                | 2 MB per picture (about 50 KB after shrinking); one upload kept per person, the old one deleted     | Uploading a profile picture. Previews share the store                                                                                                                                                                                                                                                                                                                                      |

Someone without an account spends none of these except a sign-in link.

## Source control

- **`main` is always deployable.** Never commit to it directly; every change goes through a pull request.
- **Branches:** one short-lived branch per change, cut from an up-to-date `main`, named `<type>/<short-description>` (e.g. `feat/library-status`, `fix/sign-in-redirect`). Delete the branch after merging.
- **Commits:** Conventional Commits (`feat`, `fix`, `chore`, `docs`, `refactor`, `test`, `ci`), with an optional scope for the package or app (`feat(api): ...`). Imperative summary under ~70 characters; use the body for the why.
- **Pull requests:** one logical change each, small enough to review in one sitting. The title follows Conventional Commits because it becomes the commit on `main`. The description says what changed, why, and how it was verified.
- **Merging:** squash and merge once CI is green, so `main` has one commit per PR. Never merge with failing checks.
- **Keeping up to date:** rebase a branch on `main` rather than merging `main` into it. Force-push only to your own unmerged branch, with `--force-with-lease`; never to `main`.
- **Database migrations:** one PR should not edit a migration that has already merged. Add a new one.
- **Never commit** secrets, `.env` files, build output, or local tool settings.

## Commands

Use `bun` for everything (`bun install`, `bun run <script>`, `bunx`); never npm, pnpm, or yarn. Use Vitest for tests, not `bun test`. Local Postgres runs in Docker (OrbStack).

Run everything from the repo root. All scripts read the root `.env` (copy `.env.example`).

| Command                                      | What it does                                                                                                                                                   |
| -------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `bun install`                                | Install all workspace dependencies                                                                                                                             |
| `bun dev`                                    | Start the web app at http://localhost:3000                                                                                                                     |
| `bun run build`                              | Production build                                                                                                                                               |
| `bun run lint`                               | Biome lint + format check                                                                                                                                      |
| `bun run format`                             | Biome auto-fix and format                                                                                                                                      |
| `bun run typecheck`                          | TypeScript in every package                                                                                                                                    |
| `bun run test`                               | Vitest. API tests run against a throwaway `<database>_test` database, recreated each run                                                                       |
| `bun run e2e`                                | Playwright. Starts its own dev server on port 3000, so stop `bun dev` first                                                                                    |
| `bun run db:up` / `bun run db:down`          | Start / stop local Postgres (Docker)                                                                                                                           |
| `bun run db:generate`                        | Generate a migration from schema changes in `packages/db/src/schema`                                                                                           |
| `bun run db:migrate`                         | Apply migrations                                                                                                                                               |
| `bun run db:seed`                            | Add starter titles; safe to run again. Details load from the provider when a page opens                                                                        |
| `bun run db:seed:demo`                       | Add six made-up people with libraries, reviews, lists and clubs, for looking at the app                                                                        |
| `bun run db:studio`                          | Open Drizzle Studio                                                                                                                                            |
| `bun run --cwd packages/api starter`         | Dry run of the starter catalog (`scripts/starter.ts`): well-known titles, plus link suggestions for the review page. Add `--write` to store them; it only adds |
| `bun run --cwd packages/integrations record` | Re-record the provider responses used by tests (needs real API keys in `.env`)                                                                                 |

- Run one package's script with `bun run --cwd packages/api test`.
- The phone app is run from `apps/mobile` (`bun run --cwd apps/mobile ios`) while `bun dev` serves the API; `bun dev` does not start it.
- Words both interfaces show (status names, how a rating is written) live in `packages/api/src/words.ts`, which imports nothing from the server.
- Add shadcn/ui components from `packages/ui`: `bunx shadcn@latest add <component>`.
- Deploys run `bun run vercel-build` (migrate, then build) via `apps/web/vercel.json`.
- Biome is configured in the root `biome.json` (Biome allows only one root config).
