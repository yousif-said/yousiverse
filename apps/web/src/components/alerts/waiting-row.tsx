import Link from "next/link";
import { Thumb } from "@/components/media/artwork";
import { type MyAlert, removeAlertLabel } from "@/lib/alerts";
import { agoLabel, dayOf, midSentence, shortDate, usToday } from "@/lib/days";
import { formatDate, formatPrice } from "@/lib/format";
import { type MediaType, mediaPath } from "@/lib/media";
import { PriceBar } from "./price-bar";
import { RemoveAlertButton } from "./remove-alert-button";

const RELEASE_WORDS: Record<MediaType, string> = {
  movie: "Opens",
  tv: "Starts",
  game: "Out",
  book: "Out",
};

/** How things stand for an alert with no price to show: not out yet, or when it was last checked. */
function standing(alert: MyAlert): string {
  const today = usToday();
  const { releaseDate, type } = alert.title;
  if (releaseDate && releaseDate > today) {
    const sameYear = releaseDate.slice(0, 4) === today.slice(0, 4);
    return `${RELEASE_WORDS[type]} ${sameYear ? shortDate(releaseDate) : formatDate(releaseDate)}`;
  }
  if (!alert.checkedAt) return "Not checked yet";
  return `Checked ${midSentence(agoLabel(dayOf(new Date(alert.checkedAt)), today))}`;
}

/** An alert still waiting: its title and how far off it is. */
export function WaitingRow({ alert }: { alert: MyAlert }) {
  const { title, kind, targetCents, price } = alert;

  return (
    <li className="wait">
      <Thumb title={title} decorative />
      <Link className="row__title min-w-0" href={mediaPath(title.type, title.providerId)}>
        {title.title}
      </Link>
      {price && targetCents !== null ? (
        <div>
          <div className="hint">
            Now{" "}
            <b className="mono" style={{ color: "var(--fg)" }}>
              {formatPrice(price.nowCents)}
            </b>
            ,{" "}
            {price.nowCents > targetCents
              ? `${formatPrice(price.nowCents - targetCents)} to go`
              : "at your price"}
          </div>
          <PriceBar price={price} targetCents={targetCents} />
        </div>
      ) : (
        <div className="hint">{standing(alert)}</div>
      )}
      <RemoveAlertButton
        alertId={alert.id}
        label={removeAlertLabel(title.title, kind, targetCents)}
        restore={{ mediaId: title.mediaId, kind, targetCents }}
      />
    </li>
  );
}
