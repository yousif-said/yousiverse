import { env } from "../env";
import { ProviderError } from "../errors";
import { request, requestJson } from "../http";
import { sourcesResponse, titleSourcesResponse } from "./schemas";

const API_URL = "https://api.watchmode.com/v1";
const REGION = "US";

export const offerKinds = ["subscription", "free", "tv_provider", "rent", "buy"] as const;
export type OfferKind = (typeof offerKinds)[number];

const KIND_FOR: Record<string, OfferKind> = {
  sub: "subscription",
  free: "free",
  tve: "tv_provider",
  rent: "rent",
  buy: "buy",
};

export type StreamingOffer = {
  serviceId: number;
  serviceName: string;
  kind: OfferKind;
  priceCents: number | null;
  url: string;
};

export async function getStreamingOffers(
  type: "movie" | "tv",
  tmdbId: string,
  watchmodeId: number | null = null,
): Promise<StreamingOffer[]> {
  const title = watchmodeId ?? `${type}-${encodeURIComponent(tmdbId)}`;
  const url = new URL(`${API_URL}/title/${title}/sources/`);
  url.search = new URLSearchParams({ regions: REGION, apiKey: env.WATCHMODE_API_KEY }).toString();
  const sources = await requestJson("watchmode", url, titleSourcesResponse);

  const offers = new Map<string, StreamingOffer>();
  for (const source of sources) {
    const kind = KIND_FOR[source.type];
    if (!kind || !source.web_url || source.region !== REGION) continue;

    const priceCents = source.price === null ? null : Math.round(source.price * 100);
    const key = `${source.source_id}:${kind}`;
    const existing = offers.get(key);
    if (!existing) {
      offers.set(key, {
        serviceId: source.source_id,
        serviceName: source.name,
        kind,
        priceCents,
        url: source.web_url,
      });
    } else if (
      priceCents !== null &&
      (existing.priceCents === null || priceCents < existing.priceCents)
    ) {
      existing.priceCents = priceCents;
    }
  }
  return [...offers.values()];
}

const TITLE_IDS_URL = "https://api.watchmode.com/datasets/title_id_map.csv";
const TITLE_IDS_TIMEOUT_MS = 120_000;
const TITLE_IDS_ROW = /^"?(\d+)"?,"?[^",]*"?,"?(\d+)"?,"?(movie|tv)"?,/;

export type TmdbTitle = { type: "movie" | "tv"; tmdbId: string };
export const tmdbTitleKey = ({ type, tmdbId }: TmdbTitle) => `${type}:${tmdbId}`;

/** Watchmode's own list of every title, a file of about 80 MB that costs no credits. */
export async function findTitleIds(titles: TmdbTitle[]): Promise<Map<string, number>> {
  const wanted = new Set(titles.map(tmdbTitleKey));
  const found = new Map<string, number>();
  if (wanted.size === 0) return found;

  const { body } = await request("watchmode", new URL(TITLE_IDS_URL), undefined, {
    timeoutMs: TITLE_IDS_TIMEOUT_MS,
  });
  if (!body) throw new ProviderError("watchmode", "invalid_response", "the title list is empty");

  let rows = 0;
  const read = (line: string) => {
    const [, watchmodeId, tmdbId, type] = TITLE_IDS_ROW.exec(line) ?? [];
    if (!watchmodeId || !tmdbId || (type !== "movie" && type !== "tv")) return;
    rows += 1;
    const key = tmdbTitleKey({ type, tmdbId });
    if (wanted.has(key) && !found.has(key)) found.set(key, Number(watchmodeId));
  };
  const text = new TextDecoder();
  let rest = "";
  try {
    for await (const chunk of body) {
      const lines = (rest + text.decode(chunk, { stream: true })).split("\n");
      rest = lines.pop() ?? "";
      lines.forEach(read);
    }
  } catch (cause) {
    throw new ProviderError("watchmode", "unavailable", "the title list broke off", { cause });
  }
  read(rest);
  if (rows === 0) {
    throw new ProviderError("watchmode", "invalid_response", "the title list has no titles in it");
  }
  return found;
}

export type StreamingService = {
  id: number;
  name: string;
  logoUrl: string | null;
  subscription: boolean;
};

export async function getStreamingServices(): Promise<StreamingService[]> {
  const url = new URL(`${API_URL}/sources/`);
  url.search = new URLSearchParams({ regions: REGION, apiKey: env.WATCHMODE_API_KEY }).toString();
  const sources = await requestJson("watchmode", url, sourcesResponse);

  return sources.map((source) => ({
    id: source.id,
    name: source.name,
    logoUrl: source.logo_100px?.startsWith("https://") ? source.logo_100px : null,
    subscription: KIND_FOR[source.type] === "subscription",
  }));
}
