import Link from "next/link";
import { type CSSProperties, Suspense } from "react";
import { Icon, type IconName } from "@/components/ui/icon";
import { hueOf } from "@/lib/hue";
import { Logo } from "./logo";
import { MeMenu } from "./me-menu";
import { NavBranch, NavLink } from "./nav-link";
import { SIDE_ID } from "./phone-bar";
import { SearchTrigger } from "./search-trigger";
import type { Me, Viewer } from "./viewer";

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

function Badge({ count, what }: { count: number; what: string }) {
  if (count === 0) return null;
  return (
    <span className="badge">
      {count}
      <span className="sr-only"> {what}</span>
    </span>
  );
}

type Waiting = { viewer: Promise<Viewer | null> };

async function YourItems({ viewer }: Waiting) {
  const lists = (await viewer)?.lists ?? [];
  return <Items items={YOURS} branches={{ "/lists": { what: "Your lists", places: lists } }} />;
}

async function TogetherItems({ viewer }: Waiting) {
  const clubs = (await viewer)?.clubs ?? [];
  return <Items items={TOGETHER} branches={{ "/clubs": { what: "Your clubs", places: clubs } }} />;
}

async function News({ viewer }: Waiting) {
  const news = await viewer;
  if (!news) return null;
  const count =
    news.alertsCameThrough +
    news.newFollowers +
    news.clubInvitations +
    news.newClubPosts +
    news.newRecommendations +
    news.newReplies +
    news.newLikes;
  return <Badge count={count} what="new" />;
}

async function OpenReports({ viewer }: Waiting) {
  return <Badge count={(await viewer)?.openReports ?? 0} what="open reports" />;
}

export function Sidebar({ me, viewer }: { me: Me } & Waiting) {
  return (
    <aside className="side" id={SIDE_ID}>
      <Link className="brand" href="/" aria-label="Yousiverse, home">
        <Logo />
        <span>Yousiverse</span>
      </Link>
      <SearchTrigger />
      <div className="side__places">
        <nav className="nav" aria-label="Yours">
          <Suspense fallback={<Items items={YOURS} />}>
            <YourItems viewer={viewer} />
          </Suspense>
        </nav>
        <div className="label nav__label">Together</div>
        <nav className="nav" aria-label="Together">
          <Suspense fallback={<Items items={TOGETHER} />}>
            <TogetherItems viewer={viewer} />
          </Suspense>
        </nav>
        <div className="side__foot">
          <hr className="nav__rule" />
          <nav className="nav" aria-label="More">
            <NavLink href="/notifications">
              <Icon name="bell" />
              <span>Notifications</span>
              <Suspense>
                <News viewer={viewer} />
              </Suspense>
            </NavLink>
            <NavLink href="/import">
              <Icon name="import" />
              <span>Import</span>
            </NavLink>
            {me.isReviewer && (
              <NavLink href="/admin">
                <Icon name="shield" />
                <span>Moderation</span>
                <Suspense>
                  <OpenReports viewer={viewer} />
                </Suspense>
              </NavLink>
            )}
          </nav>
        </div>
      </div>
      <MeMenu name={me.name} username={me.username} picture={me.picture} />
    </aside>
  );
}
