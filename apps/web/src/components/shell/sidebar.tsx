import Link from "next/link";
import type { CSSProperties } from "react";
import { Icon, type IconName } from "@/components/ui/icon";
import { hueOf } from "@/lib/hue";
import { Logo } from "./logo";
import { MeMenu } from "./me-menu";
import { NavBranch, NavLink } from "./nav-link";
import { SIDE_ID } from "./phone-bar";
import { SearchTrigger } from "./search-trigger";
import type { Viewer } from "./viewer";

type Item = { href: string; label: string; icon: IconName; exact?: boolean };

const YOURS: Item[] = [
  { href: "/", label: "Home", icon: "home", exact: true },
  { href: "/library", label: "Library", icon: "library" },
  { href: "/lists", label: "Lists", icon: "list" },
  { href: "/youniverses", label: "Youniverses", icon: "orbit" },
  { href: "/recommendations", label: "For you", icon: "spark" },
  { href: "/discover", label: "Discover", icon: "compass" },
  { href: "/calendar", label: "Calendar", icon: "calendar" },
];
const TOGETHER: Item[] = [
  { href: "/people", label: "People", icon: "user" },
  { href: "/for-us", label: "For us", icon: "together" },
  { href: "/clubs", label: "Clubs", icon: "clubs" },
];

/** The person's own places under one link: their lists under Lists, their clubs under Clubs. */
type Branch = { what: string; places: { id: string; name: string; hue?: number | null }[] };

function Items({ items, branches = {} }: { items: Item[]; branches?: Record<string, Branch> }) {
  return items.map(({ href, label, icon, exact }) => {
    const link = (
      <>
        <Icon name={icon} />
        <span>{label}</span>
      </>
    );
    const branch = branches[href];
    if (!branch || branch.places.length === 0) {
      return (
        <NavLink key={href} href={href} exact={exact}>
          {link}
        </NavLink>
      );
    }
    return (
      <NavBranch key={href} href={href} link={link} what={branch.what}>
        {branch.places.map((place) => (
          <NavLink key={place.id} href={`${href}/${place.id}`}>
            <span className="nav__dot">
              <i style={{ "--h": place.hue ?? hueOf(place.id) } as CSSProperties} />
            </span>
            <span className="truncate">{place.name}</span>
          </NavLink>
        ))}
      </NavBranch>
    );
  });
}

/** Every place in the app, grouped: yours, together, and what is waiting for you. */
export function Sidebar({ viewer }: { viewer: Viewer }) {
  const waiting =
    viewer.alertsCameThrough +
    viewer.newFollowers +
    viewer.clubInvitations +
    viewer.newClubPosts +
    viewer.newRecommendations +
    viewer.newReplies;
  return (
    <aside className="side" id={SIDE_ID}>
      <Link className="brand" href="/" aria-label="Yousiverse, home">
        <Logo />
        <span>Yousiverse</span>
      </Link>
      <SearchTrigger />
      <nav className="nav" aria-label="Yours">
        <Items
          items={YOURS}
          branches={{ "/lists": { what: "Your lists", places: viewer.lists } }}
        />
      </nav>
      <div className="label nav__label">Together</div>
      <nav className="nav" aria-label="Together">
        <Items
          items={TOGETHER}
          branches={{ "/clubs": { what: "Your clubs", places: viewer.clubs } }}
        />
      </nav>
      <div className="side__foot">
        <hr className="nav__rule" />
        <nav className="nav" aria-label="More">
          <NavLink href="/notifications">
            <Icon name="bell" />
            <span>Notifications</span>
            {waiting > 0 && (
              <span className="badge">
                {waiting}
                <span className="sr-only"> new</span>
              </span>
            )}
          </NavLink>
          <NavLink href="/import">
            <Icon name="import" />
            <span>Import</span>
          </NavLink>
          {viewer.isReviewer && (
            <NavLink href="/admin">
              <Icon name="shield" />
              <span>Moderation</span>
              {viewer.openReports > 0 && (
                <span className="badge">
                  {viewer.openReports}
                  <span className="sr-only"> open reports</span>
                </span>
              )}
            </NavLink>
          )}
        </nav>
        <MeMenu name={viewer.name} username={viewer.username} picture={viewer.picture} />
      </div>
    </aside>
  );
}
