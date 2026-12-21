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

const KIND_LABELS: Record<MyAlert["kind"], string> = {
  on_my_subscriptions: "On my services",
  streamable: "Streaming",
  price_at_most: "Price drop",
};

function standing(alert: MyAlert): string {
  const today = usToday();
  const { releaseDate, type } = alert.title;
  if (releaseDate && releaseDate > today) {
    const sameYear = releaseDate.slice(0, 4) === today.slice(0, 4);
    return `${RELEASE_WORDS[type]} ${sameYear ? shortDate(releaseDate) : formatDate(releaseDate)}`;
  }
  if (!alert.checkedAt) return "Pending check";
  return `Checked ${midSentence(agoLabel(dayOf(new Date(alert.checkedAt)), today))}`;
}

export function WaitingRow({ alert }: { alert: MyAlert }) {
  const { title, kind, targetCents, price } = alert;

  return (
    <li className="alert-card">
      <Thumb title={title} decorative />
      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-2">
          <Link
            className="row__title block truncate"
            href={mediaPath(title.type, title.providerId)}
          >
            {title.title}
          </Link>
          <RemoveAlertButton
            alertId={alert.id}
            label={removeAlertLabel(title.title, kind, targetCents)}
            restore={{ mediaId: title.mediaId, kind, targetCents }}
          />
        </div>
        <div className="mt-1 flex flex-wrap items-center gap-2">
          <span className="chip">{KIND_LABELS[kind]}</span>
          {price && targetCents !== null ? (
            <span className="hint">
              Now <b className="mono text-[var(--fg)]">{formatPrice(price.nowCents)}</b> ·{" "}
              {price.nowCents > targetCents
                ? `${formatPrice(price.nowCents - targetCents)} to go`
                : "at target"}
            </span>
          ) : (
            <span className="hint">{standing(alert)}</span>
          )}
        </div>
        {price && targetCents !== null && (
          <div className="mt-2">
            <PriceBar price={price} targetCents={targetCents} />
          </div>
        )}
      </div>
    </li>
  );
}
