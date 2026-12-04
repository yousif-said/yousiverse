import { Artwork } from "@/components/media/artwork";
import { Medium } from "@/components/media/medium";
import { Meter } from "@/components/media/score";
import { Avatar } from "@/components/ui/avatar";
import { Icon } from "@/components/ui/icon";
import { LIBRARY_STATUSES, STATUS_ICONS, STATUS_LABELS } from "@/lib/library";
import type { MediaType } from "@/lib/media";
import { VISIBILITY, VISIBILITY_CHOICES } from "@/lib/visibility";

/**
 * Small drawings of the app for the tour and the Help page. The titles and people in them are made up, and
 * their artwork is the app's own blank cover in the title's color, so nothing here is real.
 * Each drawing only shows what the words beside it say, so it is hidden from screen readers.
 */

function made(type: MediaType, title: string, artHue: number) {
  return { type, providerId: `help-${title}`, title, posterUrl: null, artHue, artSaturation: 55 };
}

const LANTERNS = made("tv", "Lanterns", 205);
const SALT_ROAD = made("movie", "The Salt Road", 12);
const EMBER = made("game", "Ember Run", 265);
const QUIET_HOUSE = made("book", "A Quiet House", 38);
const NIGHT_FERRY = made("movie", "Night Ferry", 150);
const HOLLOW_BELL = made("book", "The Hollow Bell", 330);

function Figure({ children }: { children: React.ReactNode }) {
  return (
    <div className="fig" aria-hidden="true">
      {children}
    </div>
  );
}

export function LibraryFigure() {
  return (
    <Figure>
      <div className="fig__shelf">
        <Artwork title={SALT_ROAD} link={false} status="finished" />
        <Artwork title={LANTERNS} link={false} status="in_progress" />
        <Artwork title={EMBER} link={false} status="want" />
        <Artwork title={QUIET_HOUSE} link={false} />
      </div>
      <div className="fig__pills">
        {LIBRARY_STATUSES.map((status) => (
          <span key={status} className="fig__pill" data-on={status === "in_progress" || undefined}>
            <Icon name={STATUS_ICONS[status]} />
            {STATUS_LABELS[status]}
          </span>
        ))}
      </div>
    </Figure>
  );
}

export function VisibilityFigure() {
  return (
    <Figure>
      <div className="fig__rows">
        {VISIBILITY_CHOICES.map((choice) => (
          <span
            key={choice.value}
            className="fig__row"
            data-on={choice.value === "friends" || undefined}
          >
            <Icon name={choice.icon} size="sm" />
            {choice.label}
            {choice.value === "friends" && (
              <span className="fig__end">
                <Icon name="check" size="sm" />
              </span>
            )}
          </span>
        ))}
      </div>
      <span className="hint">Asked once, the first time you save something</span>
    </Figure>
  );
}

export function WatchFigure() {
  return (
    <Figure>
      <div className="fig__rows">
        <span className="label">Included with your subscriptions</span>
        <span className="fig__row" data-on>
          <span className="fig__mark">S</span>
          Your streaming service
          <span className="fig__end">
            <Icon name="play" size="sm" />
          </span>
        </span>
        <span className="fig__row">
          <span className="fig__mark">R</span>
          Rent
          <span className="mono fig__end">$3.99</span>
        </span>
        <span className="fig__row">
          <span className="fig__mark">B</span>
          Buy
          <span className="mono fig__end">$14.99</span>
        </span>
      </div>
      <span className="chip chip--line">
        <Icon name="bell" size="sm" />
        Tell me when it's on mine
      </span>
    </Figure>
  );
}

/** Days of a month with something coming out on them, and what kind of title it is. */
const COMING: Record<number, MediaType> = { 4: "tv", 11: "tv", 14: "movie", 18: "tv", 22: "game" };

export function CalendarFigure() {
  return (
    <Figure>
      <div className="fig__month">
        {Array.from({ length: 28 }, (_, index) => {
          const day = index + 1;
          const type = COMING[day];
          return (
            <span
              key={day}
              className={type ? `fig__day c-${type}` : "fig__day"}
              data-on={type ? true : undefined}
            >
              {day}
            </span>
          );
        })}
      </div>
      <div className="fig__rows">
        <span className="fig__row">
          <Medium type="tv" label={false} />
          Lanterns, episode 5<small className="fig__end">in 3 days</small>
        </span>
        <span className="fig__row">
          <Medium type="movie" label={false} />
          The Salt Road
          <small className="fig__end">in 13 days</small>
        </span>
      </div>
    </Figure>
  );
}

export function UniverseFigure() {
  return (
    <Figure>
      <div className="fig__map">
        <Artwork title={made("book", "The Glass Tide", 190)} link={false} status="finished" />
        <span className="fig__edge">adapted as</span>
        <Artwork title={made("movie", "The Glass Tide", 200)} link={false} />
        <span className="fig__edge">followed by</span>
        <Artwork title={made("tv", "Undertow", 175)} link={false} />
      </div>
      <span className="score score--mine">
        <Meter value={33} />1 of 3 finished
      </span>
    </Figure>
  );
}

export function TogetherFigure() {
  return (
    <Figure>
      <div className="fig__rows">
        <span className="fig__row">
          <Avatar username="maya" name="Maya Reyes" size={26} />
          <span>
            maya <small>watched</small> Lanterns
          </span>
          <span className="score score--all fig__end">
            <Meter value={85} />
            8.5
          </span>
        </span>
        <span className="fig__row">
          <span className="fig__mark">
            <Icon name="clubs" size="sm" />
          </span>
          <span>
            Sunday Readers <small>· books only</small>
          </span>
          <small className="fig__end">12 members</small>
        </span>
        <span className="fig__row">
          <Avatar username="theo" name="Theo" size={26} />
          <span>
            theo <small>followed you back</small>
          </span>
          <small className="fig__end">Friends</small>
        </span>
      </div>
    </Figure>
  );
}

const SOURCES = ["Letterboxd", "IMDb", "Goodreads", "StoryGraph", "Steam", "Trakt"];

export function ImportFigure() {
  return (
    <Figure>
      <div className="fig__sources">
        {SOURCES.map((source) => (
          <span key={source} className="chip chip--line">
            {source}
          </span>
        ))}
      </div>
      <Icon name="import" size="lg" />
      <span className="fig__into">
        <Icon name="library" />
        Your library
      </span>
      <span className="hint">Kept: everything already there. Doubtful: listed, not guessed.</span>
    </Figure>
  );
}

export function SearchFigure() {
  return (
    <Figure>
      <div className="fig__pal">
        <div className="fig__pal-in">
          <Icon name="search" size="sm" />
          <span>Search titles, creators, and people</span>
          <span className="kbd">⌘K</span>
        </div>
        <div className="fig__rows">
          <span className="label">Pick up where you left off</span>
          <span className="fig__row" data-on>
            <Medium type="tv" label={false} />
            Lanterns
            <small className="fig__end">Episode 5 is next</small>
          </span>
          <span className="label mt-2">Your lists and clubs</span>
          <span className="fig__row">
            <Icon name="list" size="sm" />
            Rainy-day rewatches
          </span>
          <span className="fig__row">
            <Icon name="clubs" size="sm" />
            Thursday Night Noir
          </span>
        </div>
      </div>
    </Figure>
  );
}

export function ListFigure() {
  return (
    <Figure>
      <div className="fig__list">
        <div className="fig__stack">
          <Artwork title={QUIET_HOUSE} link={false} />
          <Artwork title={SALT_ROAD} link={false} />
          <Artwork title={HOLLOW_BELL} link={false} />
        </div>
        <div className="fig__list-text">
          <span className="fig__list-name">Rainy Sundays</span>
          <span className="mono fig__list-count">3 titles</span>
          <span className="fig__list-tags">
            <Medium type="book" />
            <Medium type="movie" />
          </span>
        </div>
      </div>
      <span className="chip chip--line">
        <Icon name={VISIBILITY.friends.icon} size="sm" />
        Friends can see it
      </span>
    </Figure>
  );
}

export function SuggestFigure() {
  return (
    <Figure>
      <div className="fig__rows">
        <span className="label">For you · because you rated The Salt Road 9</span>
        <div className="fig__shelf fig__shelf--left">
          <Artwork title={NIGHT_FERRY} link={false} />
          <Artwork title={LANTERNS} link={false} />
          <Artwork title={HOLLOW_BELL} link={false} />
        </div>
        <span className="label mt-2">For us</span>
        <span className="fig__row">
          <span className="fig__mark">
            <Icon name="together" size="sm" />
          </span>
          <span>
            Ember Run <small>· you and two friends would all enjoy it</small>
          </span>
        </span>
      </div>
    </Figure>
  );
}
