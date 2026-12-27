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

- **Styles** are component classes in `packages/ui/src/styles`: the shared ones in `design/*.css` (`.btn`, `.card`, `.row`, `.hero`, `.panel`, `.dial`, `.offers`, `.tile` ..., listed in order by `design.css`), one area's additions in `parts/*.css`, and tokens in `globals.css`. A stylesheet only one page needs goes in `pages/*.css` and is imported by that page's component (`door.css`, `help.css`), so no other page sends it. Use those classes; reach for Tailwind utilities only for one-off layout (`min-w-0`, `mt-4`, `sr-only`). Never hard-code a color: use the tokens (`var(--fg)`, `--fg-2`, `--fg-3`, `--surface`, `--line`, `--good`, `--warn`).
- **A page** is `<div className="page">` (or `page page--narrow`) directly inside the layout's `<main>`, with at most one `<Ambient src>` as its sibling for the blurred-artwork glow. Title pages are a `.hero` followed by a `.tgrid`.
- **Tone:** a page or part takes a title's color with `className="toned"` and `style={toneStyle(title)}` (`lib/titles.ts`). `.night` keeps a part dark in day mode (artwork with type over it).
- **A card's status menu** (`StatusMenu` in a `.card`) sits on the artwork's top right corner, placed there by the stylesheet, and is filled once the title has a status; it replaces the status mark `Artwork` would draw.
- **Titles** are drawn with `Artwork`, `Thumb`, `TitleCard`, `Shelf`, `Wall`, and `TitleRow` (`components/media`). Queries that return titles select `titleSummary` (`packages/api/src/titles.ts`), which carries what those need. `getMarks` (`lib/marks.ts`) gives the viewer's status and rating for a set of titles.
- **Parts:** `Icon` (the app's own icon set), `Avatar`, `PageHeader`, `SectionHead`, `Crumb`, `LinkTabs`, `MediumPills`, `LinkSegmented`, `Ambient`, `VisibilityChip`, `toast()` in `components/ui`; `Medium`, `Score`, `Average`, `Meter`, `ServiceMark` in `components/media`; `Button`, `Input`, `Textarea`, `Label`, `Switch`, `Dialog`, `DropdownMenu` in `packages/ui`. A streaming service or store is always shown with its `ServiceMark`.
- **The shell:** `Sidebar` lists every place a person can go; `PhoneBar` opens that same sidebar as a drawer below 1080px. Add a new place to the sidebar and both get it. Nothing a person should reach may depend on typing an address; `e2e/phone.spec.ts` checks the menu and that no page is wider than a phone.
- **Asking and telling:** `confirmAction()` (`components/ui/confirm.tsx`) asks before something that cannot be undone; never `window.confirm`. `toast(message, { failed, action })` says what happened; pass an `action` to offer Undo where one click removed something.
- **The sky and the small irregularities** (`styles/parts/cosmos.css`: stars, the logo's turning, artwork tilt, the constellation over an empty state) are decoration only. Keep them faint, never let them carry meaning, and never add another moving thing without a reason.
- **Shortcut keys** may work, but are never shown: no key caps, no "Press".
- **A sort that can go both ways** gives `SortMenu` its two `orders`, and its button says which one is on.
- **Filters are links** (`MediumPills`, `LinkSegmented`; `FilterToggle`, drawn as a checkbox, for a filter that is on or off), so every view has its own address. Buttons are for things that change data.
- **Loading:** a page that redirects (sign-in) or can answer "not found" has no `loading.tsx`, because a route-level one starts the response before the page can do either. It checks first, then wraps the rest in `<Suspense>` with its skeleton from `components/states/page-skeletons.tsx`. Title routes have none at all: the artwork a person clicked grows into the page's poster (`Artwork` with `arrives`), which only works when the page arrives in one piece.
- **Anything that scrolls sideways is `position: relative`.** Hidden text for screen readers inside it (`sr-only`) is absolutely positioned, and otherwise escapes the scroller and widens the page on a phone.
- **Words:** the place for franchises is "Youniverses" (`/youniverses`); one of them is "a Youniverse", never "a universe". A Youniverse is the same for everyone; the progress shown on it is the viewer's own.
  - **Statuses** come from `lib/library.ts` and nowhere else: `statusLabel(status, type)` wherever one title's medium is known ("Want to read", "Watched"), `STATUS_LABELS` where media are mixed (a library column, a filter: "Want", "Finished"). The fourth status is "Didn't finish", never "Dropped".
  - **Remove** takes something out of a place and it can be put back: a title from a library, a list, or a club. **Delete** destroys something a person made: a review, a list, a club, a discussion, an account. Delete always asks first (`confirmAction`); Remove offers Undo.
  - **Save** stores what a form or the rating dial holds. Nothing a person sets by moving something (a rating, a choice in a dialog) is stored until Save is pressed.

Consistency:

- **Names and titles** that lead somewhere shift to `--fg-2` under the pointer (`transition: color .15s`) and are never underlined; the standard list is in `design/base.css`. In running text a person is `.who` (bold), and a title is `<cite>` (italics in the story serif, brighter than the words around it; `TitleNames` lists several). An episode's name goes in quotation marks. Never put a title in a sentence as plain text.
- **Links inside a sentence** are `.link` (the footer's links follow it): underlined at rest, fading a little under the pointer. An action that reads as words ("Undo", "Clear", "Change email", "Report") is a `<button className="link">`; there is no other text-button style.
- **Controls** (tabs, segments, crumbs, "See all", menu items, summaries) brighten toward `--fg` under the pointer, and a boxed control also takes a `--surface` background.
- **Delete** is always `btn btn--soft btn--danger` (small where it sits among small buttons); the dialog that confirms it keeps its own button.
- **Corners** are the tokens in `globals.css`: `--r-xs` chips, `--r-sm` small buttons and menu items, `--r` buttons and fields, `--r-md` control groups, rows, menus, `--r-lg` panels and cards, `--r-xl` dialogs, tiles, large surfaces. Pills stay round; corners under 6px belong to a drawing (a bar, a medium's shape). No inline radii: skeletons take `Bone as="panel" | "surface" | "round"`.
- **Colors** are tokens even over artwork: `--ink-light` for type on artwork or a fixed color, `--ink-dark` for the dark artwork fades into, `--scrim` behind a dialog or the drawer.
- **Dates, prices, and counts** are `.mono`. Text sizes are the `--fs-*` tokens in `globals.css` (`--fs-mark` 11px to `--fs-head` 26px); title names are `--fs-ui` on a card, `--fs-body` in a row, `--fs-read` leading a ranked list (`.row__title--lead`). No other sizes, and no inline ones.
- **Focus:** a text field (input, textarea, select, search bar, palette, review box) shows the keyboard by turning its border to ink and thickening it to the global ring's 2px; everything else uses the global ring, menu items drawing it inside.
- **Several things in one place** (Home's titles in progress, Discover's featured titles, a search's best matches) are a `Deck` (`components/ui/deck.tsx`): one shown at a time, with arrows and a count. Titles put forward by the app are a `Spotlight` (`components/find/spotlight.tsx`), whose words for why ("Featured today", "Best match") are set in the story serif beside a spark, never in a box.
- **Tabs and filters never look alike.** `LinkTabs` are the parts of a page and nothing else. On an item page (a title, a club, a profile) they are on `?tab=`, the first tab at the bare address, drawn larger with `className="tabs--parts"`. What narrows a page is a pill, a segment, or a menu.
- **One line between sections,** under the whole section and midway to the next, never under a heading (the section rule in `design/page.css`; a title page's, whose sections are spaced by a gap, in `parts/title.css`). It is `--rule` everywhere: sections, tabs, the sidebar, the footer. A section that is a box of its own (`.panel`, `.fy-studio`) has no line beside it, and neither has one that opens with tabs; add a new boxed section to that rule. `--line` is for hairlines between the rows of a list and the edges of boxes.
- **Section headings** are `SectionHead` (with `eyebrow` and `art` for a section about one title, a count in `sub`, and "See all" through `more`); panels head with `.panel__title`. **Empty states** are `.empty`, spaced by the stylesheet, never by inline margins.
- **Hover, one standard.** Every piece of title artwork glows in its own color when whatever holds it is hovered: the glow rule in `design/media.css` lists every container, so add a new one there. A card or tile also lifts its inside by 3px, never the hovered element (the pointer would slip off the moving edge and set it shaking); a linked row or box lightens behind a rounded inset (the row-highlight rule beside the glow rule); nothing zooms. The glow's color is the stored `artHue`; artwork without one carries `data-measure` and `ArtColors` (`components/media/art-colors.tsx`) measures a small copy of its image in the browser, so no glow is grey unless there is no picture.
- **Hover rules go inside `@media (hover: hover)`**, always: a phone keeps the last thing touched "hovered", which left a tile lit up on a page just opened.
- **Touch screens** get no large blurs, backdrop filters, blend modes, masks, or fixed layers (`parts/touch.css` takes them away): zooming in redraws each one at the zoomed size, which can use up a phone's memory and close the page. An effect like that needs its touch version there, and `Ambient` needs a `tone` to stand in for its picture. What a finger presses is 44px: a smaller control reaches past its edges with `--reach` (`design/responsive.css`). Never turn zooming off.
- **Breakpoints** are 520, 760, 1080, and 1240px. No others.
- **Hairline lists** under a heading draw a line above each item but the first.
- **Section spacing** is `.section` between sections and `.section--tight` for what sits under tabs or filters; no inline margins between sections.
- **Item pages** (a list, club, universe, creator, season, episode, discussion) use `PageHeader size="item"`, with `eyebrow` for the chips above the title; a `Crumb` above it is spaced by the stylesheet.
- **Remove** in a row is the `iconbtn iconbtn--sm` × with an `aria-label`; in a control area it is `btn btn--ghost btn--sm`; in running text it is `button.link`. It never asks first and offers Undo, except where nothing can put it back as it was (say so in the code). A title leaves the library by pressing the status it has, on its page or in a card's menu, which its tooltip says; there is no button for it.
- **Dialogs** that hold choices until pressed end in Cancel and Save (with a secondary action, like "New list" or "Reviews and more", on the left); a dialog whose actions already happened ends in Done. Subtitles are `DialogDescription`.
- **Shared parts:** `Segmented` and `ShowMore` (`components/ui`), `TheirScore` and `RelationChip` (`components/people`) for someone else's rating and "Friends" / "Follows you", `Average` for any average. A person in a row is `PersonRow` (40px avatar). `Avatar` comes in five sizes: 20, 28, 40, 64, and 96.
- **Filters by medium** are `MediumPills` with icons and counts, starting with "Everything" (`TypeFilter`, drawn the same, where several can be chosen).
- **A library, whoever's it is,** is filtered by the one `LibraryFilters` (`components/library`). A sort by rating goes both ways: spread `sortChoices` (`lib/sorts.ts`) into `SortMenu`, with `lowest` as the reversed sort, and compare with `byRating`, which keeps unrated titles last.
- **A section that folds** uses `useFolded(name)` (`components/ui/folded.tsx`), which keeps the choice in `profiles.collapsed` so it holds on every device. Give it a name that never changes for the same thing (`because:<mediaId>`); only the latest 100 are kept.
- **Errors:** in a form, beside its button; for a one-click action, a `toast` with `failed`. Both say "Couldn't [do it]. Try again."
- **Marks for what is new** on the Notifications page are `NewChip`, which keeps the mark after the page has counted it as seen.
- **Empty states:** a `.d3` heading when a whole page or section is empty, a sentence, then the one way forward as `btn btn--soft btn--sm` (`btn--primary` when it is the page's only content).
- **A show's thumbnail** in a row of mixed media is two thirds the row's height, so it reads about as large as a poster beside it; rows of mixed media give the thumbnail a fixed column so names line up.
