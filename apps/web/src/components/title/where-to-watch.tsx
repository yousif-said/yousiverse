import type { RouterOutputs } from "@yousiverse/api";
import Link from "next/link";
import { Suspense } from "react";
import { ServiceMark } from "@/components/media/service-mark";
import { agoLabel, dayOf, midSentence, usToday } from "@/lib/days";
import { formatPrice } from "@/lib/format";
import { getQueryClient, trpc } from "@/trpc/server";
import { ComingOut, NewTab, OffersLoading, OffersNote, OUTBOUND } from "./offers";
import { AlertToggle } from "./offers-alert";

type Props = {
  title: { mediaId: string; type: "movie" | "tv"; title: string; releaseDate: string | null };
};

type Offer = NonNullable<RouterOutputs["availability"]["streaming"]["offers"]>[number];
type StreamingAlert = "on_my_subscriptions" | "streamable";

const ALERT_LABELS: Record<StreamingAlert, string> = {
  on_my_subscriptions: "Tell me when it's on my services",
  streamable: "Tell me when it can be streamed",
};

const listed = new Intl.ListFormat("en-US", { type: "conjunction" });
const namesOf = (offers: Offer[]) => listed.format(offers.map((offer) => offer.service));

function Tile({ offer }: { offer: Offer }) {
  return (
    <a className="svc" href={offer.url} {...OUTBOUND}>
      <ServiceMark name={offer.service} logoUrl={offer.logoUrl} />
      {offer.service}
      {offer.priceCents !== null && <span className="mono">{formatPrice(offer.priceCents)}</span>}
      <NewTab />
    </a>
  );
}

async function Offers({ title }: Props) {
  const queryClient = getQueryClient();
  const { mediaId } = title;
  const isShow = title.type === "tv";
  // Nothing streams a title before it is out, so its offers are not asked for until then.
  const comingOn = title.releaseDate && title.releaseDate > usToday() ? title.releaseDate : null;
  const [alerts, availability] = await Promise.all([
    queryClient.fetchQuery(trpc.alerts.forTitle.queryOptions({ mediaId })),
    comingOn ? null : queryClient.fetchQuery(trpc.availability.streaming.queryOptions({ mediaId })),
  ]);

  /** The button for one kind of alert, pressed while the viewer has that alert waiting. */
  const alertToggle = (kind: StreamingAlert, setLabel?: string) => {
    // An alert that already came through is done; it is on the alerts page, not here.
    const waiting = alerts.alerts.find((alert) => alert.kind === kind && !alert.triggeredAt);
    return (
      <AlertToggle
        mediaId={mediaId}
        kind={kind}
        label={ALERT_LABELS[kind]}
        setLabel={setLabel}
        alertId={waiting?.id ?? null}
      />
    );
  };

  if (comingOn) {
    return (
      <ComingOut
        label={isShow ? "Premieres" : "In theaters"}
        date={comingOn}
        note="Streaming details appear once it is out."
        action={alertToggle("streamable")}
      />
    );
  }
  if (!availability?.offers) {
    return (
      <OffersNote>
        Where to watch this could not be checked right now. Try again in a little while.
      </OffersNote>
    );
  }

  const { offers } = availability;
  const ofKind = (kind: Offer["kind"]) => offers.filter((offer) => offer.kind === kind);
  // Each of the viewer's own services that has it is a way to watch now; the rows under that
  // list everywhere else.
  const mine = offers.filter((offer) => offer.included);
  const elsewhere = ofKind("subscription").filter((offer) => !offer.included);
  const hasSubscriptions = availability.subscriptionCount > 0;
  const canBeStreamed = offers.some(
    (offer) => offer.kind === "subscription" || offer.kind === "free",
  );
  const rows = [
    { label: mine.length > 0 ? "Other subscriptions" : "Subscription", offers: elsewhere },
    { label: "Free with ads", offers: ofKind("free") },
    { label: "With a TV provider", offers: ofKind("tv_provider") },
    { label: isShow ? "Rent an episode" : "Rent", offers: ofKind("rent") },
    { label: isShow ? "Buy an episode" : "Buy", offers: ofKind("buy") },
  ].filter((row) => row.offers.length > 0);

  const leadAction = hasSubscriptions ? (
    alertToggle("on_my_subscriptions")
  ) : canBeStreamed ? (
    <Link className="btn btn--sm btn--soft" href="/settings/subscriptions">
      Select your subscriptions
    </Link>
  ) : (
    alertToggle("streamable")
  );
  // The lead holds one action. When that is the alert about the viewer's own services and
  // nothing streams the title at all, the wider alert goes in the footer.
  const alsoStreamable = hasSubscriptions && mine.length === 0 && !canBeStreamed;
  // "Select your subscriptions" in the lead already goes to Settings.
  const accountLinked = hasSubscriptions || !canBeStreamed;
  const accountLink = (
    <Link className="link" href="/settings/subscriptions">
      Your subscriptions
    </Link>
  );
  const checked = midSentence(agoLabel(dayOf(new Date(availability.checkedAt))));

  return (
    <div className="offers">
      {mine.length > 0 ? (
        <div className="offers__now offers__now--mine">
          <span className="label">Included with your subscriptions</span>
          <div className="offers__watch">
            {mine.map((offer) => (
              <a key={offer.id} className="btn btn--tone btn--lg" href={offer.url} {...OUTBOUND}>
                <ServiceMark name={offer.service} logoUrl={offer.logoUrl} />
                Watch on {offer.service}
                <NewTab />
              </a>
            ))}
          </div>
        </div>
      ) : (
        <div className="offers__now offers__now--plain">
          <div>
            <span className="label">
              {hasSubscriptions ? "Not on your subscriptions" : "Streaming"}
            </span>
            <p className="offers__says">
              {offers.length === 0
                ? "Not available to stream, rent, or buy in the US right now."
                : elsewhere.length > 0
                  ? `Streaming on ${namesOf(elsewhere)}.`
                  : "Not on any subscription."}
            </p>
          </div>
          {leadAction}
        </div>
      )}

      {rows.length > 0 && (
        <dl>
          {rows.map((row) => (
            <div key={row.label} className="offers__row">
              <dt>{row.label}</dt>
              <dd>
                {row.offers.map((offer) => (
                  <Tile key={offer.id} offer={offer} />
                ))}
              </dd>
            </div>
          ))}
        </dl>
      )}

      <div className="offers__foot">
        <span>
          US only{isShow && ", prices per episode"}. Refreshed {checked}
          {availability.outOfDate && ", and it could not be checked again just now"}. Streaming data
          from{" "}
          <a className="link" href="https://www.watchmode.com" {...OUTBOUND}>
            Watchmode
          </a>
          .
        </span>
        {alsoStreamable ? (
          <div className="offers__more">
            {alertToggle("streamable", "Alert on for streaming anywhere")}
            {accountLink}
          </div>
        ) : (
          accountLinked && accountLink
        )}
      </div>
    </div>
  );
}

/** Where a movie or show can be watched, the viewer's own services first, with its alerts. */
export async function WhereToWatch({ title }: Props) {
  return (
    <Suspense fallback={<OffersLoading>Checking where to watch…</OffersLoading>}>
      <Offers title={title} />
    </Suspense>
  );
}
