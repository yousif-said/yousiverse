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

const WAITING_WORDS: Partial<Record<MyAlert["kind"], string>> = {
  on_my_subscriptions: "Not on your subscriptions yet",
  streamable: "Not streaming yet",
};

function comingOn({ title }: MyAlert): string | null {
  const today = usToday();
  const { releaseDate, type } = title;
  if (!releaseDate || releaseDate <= today) return null;
  const sameYear = releaseDate.slice(0, 4) === today.slice(0, 4);
  return `${RELEASE_WORDS[type]} ${sameYear ? shortDate(releaseDate) : formatDate(releaseDate)}`;
}

export function WaitingRow({ alert }: { alert: MyAlert }) {
  const { title, kind, targetCents, price } = alert;
  const about = [WAITING_WORDS[kind], comingOn(alert)].filter(Boolean).join(" · ");

  return (
    <li className="alert-card">
      <Thumb title={title} decorative />
      <div className="min-w-0 flex-1">
        <Link className="row__title block truncate" href={mediaPath(title.type, title.providerId)}>
          {title.title}
        </Link>
        {about && <div className="row__sub">{about}</div>}
        {kind === "price_at_most" && (
          <dl className="alert-prices">
            {price && (
              <div>
                <dt>Price now</dt>
                <dd>{formatPrice(price.nowCents)}</dd>
              </div>
            )}
            <div>
              <dt>Alert me at</dt>
              <dd>{targetCents === null ? "Any drop" : `${formatPrice(targetCents)} or less`}</dd>
            </div>
          </dl>
        )}
      </div>
      <RemoveAlertButton
        alertId={alert.id}
        label={removeAlertLabel(title.title, kind, targetCents)}
      />
    </li>
  );
}
