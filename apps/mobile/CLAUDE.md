# Phone app

Rules for everything under `apps/mobile`. The repo-wide rules are in the root `CLAUDE.md`.

@AGENTS.md

Where this file and `AGENTS.md` disagree, this file wins: lint and format with Biome from the repo root (`bun run lint`), never `expo lint`, and use `bun`/`bunx`, never `npx`.

## What it is

The iPhone app, built with Expo (SDK 58) and Expo Router. iOS only for now (`platforms` in `app.json`); bundle identifier `app.yousiverse`, address scheme `yousiverse`. It is a second interface to the same API: no business logic lives here.

- **API:** every call goes through tRPC (`src/lib/api.tsx`) to the web app's `/api/trpc`, typed by `AppRouter`. Import only types from `@yousiverse/api`; the only things imported from it at runtime are `@yousiverse/api/words`, the plain words and formatting shared with the web, and `isAwaited` from `@yousiverse/api/dates`. Never import anything that reaches the database, auth, or a provider.
- **Where the API is:** `EXPO_PUBLIC_API_URL` (see `.env.example`). Without it the app talks to `http://localhost:3000`, which is what a simulator needs. It is public: never put a secret in an `EXPO_PUBLIC_` variable.
- **Signing in** is by the six-digit code from the sign-in email (`src/app/sign-in.tsx`). The server side is Better Auth's `expo` plugin in `packages/auth`, which trusts the app's scheme. The session cookie is kept in the keychain (`expo-secure-store`) by `src/lib/auth-client.ts` and sent with each API request. Google and Apple sign-in are not built.
- **Screens** are files in `src/app`. `sign-in` is the only one open to someone signed out; `(app)` holds everything else, and shows `welcome` (first name and username) before anything when the API says `needsSetup`. Guards are `Stack.Protected`.
- **Design** follows the web's design system (`apps/web/CLAUDE.md`): the tokens are copied into `src/lib/theme.ts`, type is `Text` (`src/components/text.tsx`), and a title is drawn with `Artwork` in its medium's shape. Night and day both. No raw colors or font names in screens.
- **The web's rules still hold:** finishing needs a rating (`LibraryActions` opens the rating first), "Didn't finish" offers one, nothing set by moving the rating is stored until Save, and the first save asks who can see what the person adds. Status words, and the question asked before a status change (`questionBefore`), come from `@yousiverse/api/words`.
- **One sheet at a time:** iOS will not open a second `Sheet` while the first is closing, so a question that follows another changes what the open sheet shows.
- **Freshness:** a `Screen` asks again for whatever is out of date when it is looked at again, as does the whole app when it is opened again or comes back online (`src/lib/api.tsx`). `onRefresh` is only for a pull.
- **News is seen when it is looked at:** Notifications marks a kind as seen through `useSeen`, which waits until the tab is in front.
- **Today** is the US day (`usToday` in `src/lib/days.ts`), never the phone's.
- **Links to the web** open in a browser that does not share the app's session, so a page that needs an account is opened with `openWebSignedIn` (`src/lib/open-web.ts`), which carries the sign-in; `openWeb` is for the rest. Build a screen in the app rather than link to a page from a notification.
- **A suspended account:** `home.shell` answers FORBIDDEN for nobody else, so the app shows `Suspended` for it and nothing more.
- **Accessibility:** every control has a role and a label that names what it acts on. A row that opens something is read as one thing, so a control of its own goes under it (`TitleRow`'s `below`), where VoiceOver can reach it. The rating can be changed with VoiceOver (it is an `adjustable`).

## Running it

| Command                                 | What it does                                                                                                                                                      |
| --------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `bun dev` (repo root)                   | The web app and API, which the phone app needs running                                                                                                            |
| `bun run --cwd apps/mobile ios`         | Starts Expo and opens the app in the iOS simulator (in Expo Go)                                                                                                   |
| `bun run --cwd apps/mobile start`       | Starts Expo only                                                                                                                                                  |
| `bun run --cwd apps/mobile test`        | Vitest, for the plain logic in `src/lib`                                                                                                                          |
| `bunx expo install <package>` (in here) | Adds an Expo package at the version this SDK expects                                                                                                              |
| `bunx expo-doctor` (in here)            | Checks the project. It reports duplicate copies of a few Expo packages at the same version, which comes from Bun's isolated installs and has not caused a problem |

The sign-in code is printed in the web app's terminal on a developer's machine, as on the web.

Not set up yet: a development build (needs CocoaPods), EAS builds, TestFlight, and an Apple developer account. Until then it runs in Expo Go.
