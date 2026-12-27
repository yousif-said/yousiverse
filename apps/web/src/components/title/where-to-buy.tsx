import { Suspense } from "react";
import { ServiceMark } from "@/components/media/service-mark";
import { usToday } from "@/lib/days";
import { formatDay, formatPrice } from "@/lib/format";
import { getQueryClient, trpc } from "@/trpc/server";
import { ComingOut, NewTab, OffersLoading, OffersNote, OUTBOUND } from "./offers";
import { PriceAlert } from "./offers-alert";
import { suggestedTarget } from "./offers-prices";
import { PriceBar } from "./price-bar";

type Props = {
  title: { mediaId: string; title: string; releaseDate: string | null };
};

async function Prices({ title }: Props) {
  const queryClient = getQueryClient();
  const alertsQuery = trpc.alerts.forTitle.queryOptions({ mediaId: title.mediaId });
  void queryClient.prefetchQuery(alertsQuery);
  const prices = await queryClient.fetchQuery(
    trpc.availability.gamePrices.queryOptions({ mediaId: title.mediaId }),
  );

  const [best] = prices.deals ?? [];
  if (!best && title.releaseDate && title.releaseDate > usToday()) {
    return <ComingOut label="Out" date={title.releaseDate} note="Store prices appear at release" />;
  }
  if (!prices.deals) {
    return <OffersNote>Couldn't check prices</OffersNote>;
  }
  if (!best) {
    return (
      <OffersNote>
        {prices.onSteam ? "No PC store prices right now" : "Not sold on PC stores"}
      </OffersNote>
    );
  }

  const alerts = await queryClient.fetchQuery(alertsQuery);
  const waiting = alerts.alerts.find(
    (alert) => alert.kind === "price_at_most" && !alert.triggeredAt,
  );
  const target = waiting?.targetCents ?? null;

  const off =
    best.regularPriceCents > 0
      ? Math.round((1 - best.priceCents / best.regularPriceCents) * 100)
      : 0;
  const onSaleSomewhere = prices.deals.some((deal) => deal.priceCents < deal.regularPriceCents);
  const usual = Math.max(...prices.deals.map((deal) => deal.regularPriceCents));
  const standing = [
    off > 0
      ? `${off}% off ${formatPrice(best.regularPriceCents)}`
      : !onSaleSomewhere && "Not on sale",
    prices.lowestEverCents !== null && `Lowest ever: ${formatPrice(prices.lowestEverCents)}`,
  ].filter(Boolean);

  return (
    <div className="offers">
      <div className="offers__now">
        <div>
          <span className="label">Cheapest right now</span>
          <div className="d3">
            <span className="mono">{formatPrice(best.priceCents)}</span> at {best.shop}
          </div>
          {standing.length > 0 && <p>{standing.join(" · ")}</p>}
        </div>
        <a className="btn btn--primary btn--lg" href={best.url} {...OUTBOUND}>
          <ServiceMark name={best.shop} />
          Buy on {best.shop}
          <NewTab />
        </a>
      </div>

      <dl>
        <div className="offers__row">
          <dt>Buy</dt>
          <dd>
            {prices.deals.map((deal) => (
              <a key={deal.id} className="svc" href={deal.url} {...OUTBOUND}>
                <ServiceMark name={deal.shop} />
                <span className="svc__name">{deal.shop}</span>
                {deal.priceCents < deal.regularPriceCents && (
                  <s className="mono">
                    <span className="sr-only">Usually </span>
                    {formatPrice(deal.regularPriceCents)}
                  </s>
                )}
                <span className="mono">{formatPrice(deal.priceCents)}</span>
                <NewTab />
              </a>
            ))}
          </dd>
        </div>
      </dl>

      <PriceBar
        nowCents={best.priceCents}
        regularCents={usual}
        lowestEverCents={prices.lowestEverCents}
        targetCents={target}
      />

      <div className="offers__foot">
        <span>
          US PC prices from{" "}
          <a className="link" href="https://isthereanydeal.com" {...OUTBOUND}>
            IsThereAnyDeal
          </a>
          {prices.outOfDate && ` · From ${formatDay(new Date(prices.checkedAt))}`}
        </span>
        {best.priceCents > 0 && (
          <PriceAlert
            mediaId={title.mediaId}
            alert={waiting && target !== null ? { id: waiting.id, targetCents: target } : null}
            suggestedCents={suggestedTarget(best.priceCents)}
          />
        )}
      </div>
    </div>
  );
}

export async function WhereToBuy({ title }: Props) {
  return (
    <Suspense fallback={<OffersLoading>Checking prices…</OffersLoading>}>
      <Prices title={title} />
    </Suspense>
  );
}
