import igdb from "./igdb.json" with { type: "json" };
import itad from "./itad.json" with { type: "json" };
import openLibrary from "./open-library.json" with { type: "json" };
import resend from "./resend.json" with { type: "json" };
import shelves from "./shelves.json" with { type: "json" };
import steam from "./steam.json" with { type: "json" };
import tmdb from "./tmdb.json" with { type: "json" };
import trakt from "./trakt.json" with { type: "json" };
import watchmode from "./watchmode.json" with { type: "json" };
import wikidata from "./wikidata.json" with { type: "json" };

type Fixture = { status: number; body: unknown };

const fixtures: Record<string, Fixture> = {
  ...igdb,
  ...itad,
  ...openLibrary,
  ...resend,
  ...shelves,
  ...steam,
  ...tmdb,
  ...trakt,
  ...watchmode,
  ...wikidata,
};

const CREDENTIAL_PARAMS = ["api_key", "apiKey", "key"];
const BODY_IGNORED_HOSTS = new Set(["api.resend.com"]);

export function fixtureKey(url: URL, init?: RequestInit): string {
  const params = new URLSearchParams(url.search);
  for (const name of CREDENTIAL_PARAMS) params.delete(name);
  params.sort();
  const query = params.size > 0 ? `?${params}` : "";
  const hasBody = typeof init?.body === "string" && !BODY_IGNORED_HOSTS.has(url.host);
  const body = hasBody ? ` ${init?.body}` : "";
  return `${init?.method ?? "GET"} ${url.host}${url.pathname}${query}${body}`;
}

export const fixtureFetch: typeof fetch = async (input, init) => {
  const key = fixtureKey(new URL(input instanceof Request ? input.url : input), init);
  const fixture = fixtures[key];
  if (!fixture) {
    throw new Error(`No recorded response for "${key}". Add it to scripts/record.ts.`);
  }
  const isFile = key.endsWith(".csv");
  return isFile
    ? new Response(String(fixture.body), { status: fixture.status })
    : Response.json(fixture.body, { status: fixture.status });
};
