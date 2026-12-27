import Link from "next/link";
import { Thumb } from "@/components/media/artwork";
import { type MyAlert, removeAlertLabel } from "@/lib/alerts";
import { shortDate, usToday } from "@/lib/days";
import { formatDate, formatPrice } from "@/lib/format";
import { type MediaType, mediaPath } from "@/lib/media";
import { RemoveAlertButton } from "./remove-alert-button";

const RELEASE_WORDS: Record<MediaType, string> = {
  movie: "Opens",
  tv: "Starts",
  game: "Out",
  book: "Out",
};

function waitingFor({ kind, targetCents }: MyAlert): string {
  if (kind === "on_my_subscriptions") return "Not on your subscriptions yet";
  if (kind === "streamable") return "Not streaming yet";
  return targetCents === null ? "Price drop" : `Alert at ${formatPrice(targetCents)}`;
}

function comingOn({ title }: MyAlert): string | null {
  const today = usToday();
  const { releaseDate, type } = title;
  if (!releaseDate || releaseDate <= today) return null;
  const sameYear = releaseDate.slice(0, 4) === today.slice(0, 4);
  return `${RELEASE_WORDS[type]} ${sameYear ? shortDate(releaseDate) : formatDate(releaseDate)}`;
}

export function WaitingRow({ alert }: { alert: MyAlert }) {
  const { title, kind, targetCents, price } = alert;
  const coming = comingOn(alert);

  return (
    <li className="alert-card">
      <Thumb title={title} decorative />
      <div className="min-w-0 flex-1">
        <Link className="row__title block truncate" href={mediaPath(title.type, title.providerId)}>
          {title.title}
        </Link>
        <div className="row__sub">
          {[waitingFor(alert), price && `now ${formatPrice(price.nowCents)}`, coming]
            .filter(Boolean)
            .join(" · ")}
        </div>
      </div>
      <RemoveAlertButton
        alertId={alert.id}
        label={removeAlertLabel(title.title, kind, targetCents)}
      />
    </li>
  );
}
