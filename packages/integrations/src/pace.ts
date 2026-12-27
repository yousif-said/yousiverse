import { env } from "./env";
import { ProviderError, type ProviderName } from "./errors";

// How many requests this server may start in one second. Each server counts its own.
const EACH_SECOND: Record<ProviderName, number> = {
  tmdb: 30,
  igdb: 4,
  open_library: env.CONTACT_EMAIL ? 3 : 1,
  watchmode: 2,
  itad: 5,
  steam: 5,
  trakt: 3,
  wikidata: 2,
  resend: 2,
};
const SECOND_MS = 1000;
const LONGEST_WAIT_MS = 10_000;

const started = new Map<ProviderName, number[]>();

export const pause = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

export async function takeTurn(provider: ProviderName): Promise<void> {
  const most = EACH_SECOND[provider];
  const turns = started.get(provider) ?? [];
  const now = Date.now();
  const at = Math.max(now, (turns.at(-most) ?? 0) + SECOND_MS);
  if (at - now > LONGEST_WAIT_MS) {
    throw new ProviderError(provider, "rate_limited", "too many requests are already waiting");
  }
  started.set(provider, [...turns, at].slice(-most));
  if (at > now) await pause(at - now);
}
