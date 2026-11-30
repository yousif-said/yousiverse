# Web app

Rules for everything under `apps/web` and `packages/ui`. The repo-wide rules are in the root `CLAUDE.md`.

@AGENTS.md

## Design system

Seven rules hold everywhere:

1. **The interface is monochrome; the artwork is the light.** Buttons, text, and surfaces are ink and ivory. Color comes from titles and from one hue per medium (`--movie`, `--tv`, `--game`, `--book`).
2. **Every medium keeps its shape**, at every size: a movie is a 2:3 poster, a show is a 16:9 screen with its name set over it, a game is a 3:4 case, a book is a book with a spine.
3. **One lead per page.** If two things compete, one moves down.
4. **Serif for stories, sans for the interface, mono for measurements**: Fraunces (`--display`) for titles and big numbers, Hanken Grotesk (`--sans`) for what you operate, Geist Mono (`--mono`) for prices, dates, and counts.
5. **Rings mean a rating or progress** (`Meter`, `Score`, `Average`). Nothing else is a ring.
6. **Night first, day equal.** Night is the default; day is designed, not inverted. Check both.
7. **Nothing is only color.** A medium has a shape and an icon; a state has a word.

How it is built:

- **Styles** are component classes in `packages/ui/src/styles/design.css` (`.btn`, `.card`, `.row`, `.hero`, `.panel`, `.dial`, `.offers`, `.tile` ...), with tokens in `globals.css` and page-specific additions in `styles/parts/*.css`. Use those classes; reach for Tailwind utilities only for one-off layout (`min-w-0`, `mt-4`, `sr-only`). Never hard-code a color: use the tokens (`var(--fg)`, `--fg-2`, `--fg-3`, `--surface`, `--line`, `--good`, `--warn`).
- **A page** is `<div className="page">` (or `page page--narrow`) directly inside the layout's `<main>`, with at most one `<Ambient src>` as its sibling for the blurred-artwork glow. Title pages are a `.hero` followed by a `.tgrid`.
- **Tone:** a page or part takes a title's color with `className="toned"` and `style={toneStyle(title)}` (`lib/titles.ts`). `.night` keeps a part dark in day mode (artwork with type over it).
- **Titles** are drawn with `Artwork`, `Thumb`, `TitleCard`, `Shelf`, `Wall`, and `TitleRow` (`components/media`). Queries that return titles select `titleSummary` (`packages/api/src/titles.ts`), which carries what those need. `getMarks` (`lib/marks.ts`) gives the viewer's status and rating for a set of titles.
- **Parts:** `Icon` (the app's own icon set), `Avatar`, `PageHeader`, `SectionHead`, `Crumb`, `LinkTabs`, `LinkSegmented`, `Ambient`, `VisibilityChip`, `toast()` in `components/ui`; `Medium`, `Score`, `Average`, `Meter`, `ServiceMark` in `components/media`; `Button`, `Input`, `Textarea`, `Label`, `Switch`, `Dialog`, `DropdownMenu` in `packages/ui`. A streaming service or store is always shown with its `ServiceMark`.
- **The shell:** `Sidebar` lists every place a person can go; `PhoneBar` opens that same sidebar as a drawer below 1080px. Add a new place to the sidebar (and to `PAGES` in `palette-items.ts`) and both get it. Nothing a person should reach may depend on typing an address; `e2e/phone.spec.ts` checks the menu and that no page is wider than a phone.
- **Asking and telling:** `confirmAction()` (`components/ui/confirm.tsx`) asks before something that cannot be undone; never `window.confirm`. `toast(message, { failed, action })` says what happened; pass an `action` to offer Undo where one click removed something.
- **The sky and the small irregularities** (`styles/parts/cosmos.css`: stars, the logo's turning, artwork tilt, the constellation over an empty state) are decoration only. Keep them faint, never let them carry meaning, and never add another moving thing without a reason.
- **Filters are links** (`LinkTabs`, `LinkSegmented`), so every view has its own address. Buttons are for things that change data.
- **Loading:** a page that redirects (sign-in) or can answer "not found" has no `loading.tsx`, because a route-level one starts the response before the page can do either. It checks first, then wraps the rest in `<Suspense>` with its skeleton from `components/states/page-skeletons.tsx`. Title routes have none at all: the artwork a person clicked grows into the page's poster (`Artwork` with `arrives`), which only works when the page arrives in one piece.
- **Anything that scrolls sideways is `position: relative`.** Hidden text for screen readers inside it (`sr-only`) is absolutely positioned, and otherwise escapes the scroller and widens the page on a phone.
- **Words:** the place for franchises is "Youniverses" (`/youniverses`); one of them is "a universe".
  - **Statuses** come from `lib/library.ts` and nowhere else: `statusLabel(status, type)` wherever one title's medium is known ("Want to read", "Watched"), `STATUS_LABELS` where media are mixed (a library column, a filter: "Want", "Finished").
  - **Remove** takes something out of a place and it can be put back: a title from a library, a list, or a club. **Delete** destroys something a person made: a review, a list, a club, a discussion, an account. Delete always asks first (`confirmAction`); Remove offers Undo.
  - **Save** stores what a form or the rating dial holds. Nothing a person sets by moving something (a rating, a choice in a dialog) is stored until Save is pressed.
