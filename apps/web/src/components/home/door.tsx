import "@yousiverse/ui/door.css";
import { signInMethods } from "@yousiverse/auth";
import Link from "next/link";
import { Artwork } from "@/components/media/artwork";
import { Logo } from "@/components/shell/logo";
import { SignInForm } from "@/components/sign-in-form";
import { Icon } from "@/components/ui/icon";
import { wallColumns } from "@/lib/home";
import { getQueryClient, trpc } from "@/trpc/server";

const WALL_COLUMNS = 4;

const SITE = "https://yousiverse.com";
const ABOUT_THE_SITE = JSON.stringify({
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Organization",
      "@id": `${SITE}/#organization`,
      name: "Yousiverse",
      url: `${SITE}/`,
      logo: `${SITE}/icons/logo-512.png`,
    },
    {
      "@type": "WebSite",
      "@id": `${SITE}/#website`,
      name: "Yousiverse",
      url: `${SITE}/`,
      publisher: { "@id": `${SITE}/#organization` },
    },
  ],
});

async function Wall() {
  const titles = await getQueryClient().fetchQuery(trpc.home.wall.queryOptions());
  return (
    <div className="door__wall" aria-hidden="true">
      {wallColumns(titles, WALL_COLUMNS).map((column, index) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: the columns are fixed positions, never reordered.
        <div key={index} className="door__col">
          {["first", "again"].flatMap((pass) =>
            column.map((title) => (
              <Artwork
                key={`${pass}:${title.mediaId}`}
                title={title}
                link={false}
                className={pass === "again" ? "door__again" : undefined}
              />
            )),
          )}
        </div>
      ))}
    </div>
  );
}

export function Door({ redirectTo }: { redirectTo: string }) {
  return (
    <div className="door">
      <script type="application/ld+json">{ABOUT_THE_SITE}</script>
      <div className="door__copy">
        <Link className="brand brand--bare" href="/">
          <Logo large />
          <span>Yousiverse</span>
        </Link>
        <h1 className="d1 mt-5">
          Everything you watch, play, and read. <em>Your youniverse.</em>
        </h1>
        <p className="lede">
          Yousiverse is your home for TV shows, movies, video games, and books. Track, rate, and
          discover more titles with friends.
        </p>
        <SignInForm methods={signInMethods} redirectTo={redirectTo} />
        <div className="door__media">
          <span className="med med--movie">
            <Icon name="movie" size="sm" />
            Movies
          </span>
          <span className="med med--tv">
            <Icon name="tv" size="sm" />
            TV
          </span>
          <span className="med med--game">
            <Icon name="game" size="sm" />
            Games
          </span>
          <span className="med med--book">
            <Icon name="book" size="sm" />
            Books
          </span>
        </div>
        <div className="door__features">
          <div className="door__feat">
            <span className="door__feat-ic">
              <Icon name="orbit" size="sm" />
            </span>
            <b>Youniverses</b>
            <span>Stories linked across media</span>
          </div>
          <div className="door__feat">
            <span className="door__feat-ic">
              <Icon name="bell" size="sm" />
            </span>
            <b>Alerts</b>
            <span>Streaming &amp; price drops</span>
          </div>
          <div className="door__feat">
            <span className="door__feat-ic">
              <Icon name="clubs" size="sm" />
            </span>
            <b>Clubs</b>
            <span>Pick and discuss together</span>
          </div>
          <div className="door__feat">
            <span className="door__feat-ic">
              <Icon name="import" size="sm" />
            </span>
            <b>Imports</b>
            <span>Bring your full history</span>
          </div>
        </div>
        <p className="hint door__credits">
          Artwork via <a href="https://www.themoviedb.org">TMDB</a>,{" "}
          <a href="https://www.igdb.com">IGDB</a>, and{" "}
          <a href="https://openlibrary.org">Open Library</a> ·{" "}
          <Link href="/help">How it works</Link> · <Link href="/credits">Credits</Link> ·{" "}
          <Link href="/privacy">Privacy</Link>
        </p>
      </div>
      <Wall />
      <div className="door__glow" />
    </div>
  );
}
