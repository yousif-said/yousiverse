import type { z } from "zod";
import { ProviderError, type ProviderName } from "./errors";
import { pause, takeTurn } from "./pace";

const DEFAULT_TIMEOUT_MS = 10_000;
const USUAL_RETRY_MS = 1000;
const LONGEST_RETRY_MS = 5000;

const usesFixtures = () => process.env.PROVIDER_FIXTURES === "true";

async function transport(): Promise<typeof fetch> {
  if (!usesFixtures()) return fetch;
  if (process.env.NODE_ENV === "production") {
    throw new Error("PROVIDER_FIXTURES must not be set in production.");
  }
  const { fixtureFetch } = await import("./fixtures/fixture-fetch");
  return fixtureFetch;
}

function retryDelay(response: Response): number | null {
  const asked = response.headers.get("retry-after");
  if (asked === null) return USUAL_RETRY_MS;
  const ms = /^\d+$/.test(asked) ? Number(asked) * 1000 : Date.parse(asked) - Date.now();
  if (Number.isNaN(ms)) return USUAL_RETRY_MS;
  return ms <= LONGEST_RETRY_MS ? Math.max(0, ms) : null;
}

// An email whose answer was lost may still have gone out, so only an outright refusal is tried again.
const isWorthRetrying = (provider: ProviderName, status: number) =>
  status === 429 || (status === 503 && provider !== "resend");

type Options = { notFoundStatuses?: number[]; timeoutMs?: number };

export async function request(
  provider: ProviderName,
  url: URL,
  init?: RequestInit,
  options: Options = {},
): Promise<Response> {
  const send = await transport();
  const attempt = async () => {
    if (!usesFixtures()) await takeTurn(provider);
    try {
      return await send(url, {
        ...init,
        signal: AbortSignal.timeout(options.timeoutMs ?? DEFAULT_TIMEOUT_MS),
      });
    } catch (cause) {
      throw new ProviderError(provider, "unavailable", `request to ${url.pathname} failed`, {
        cause,
      });
    }
  };

  let response = await attempt();
  if (isWorthRetrying(provider, response.status)) {
    const delay = retryDelay(response);
    if (delay !== null) {
      await pause(delay);
      response = await attempt();
    }
  }
  if (response.ok) return response;

  const kind =
    response.status === 404 || options.notFoundStatuses?.includes(response.status)
      ? "not_found"
      : response.status === 429
        ? "rate_limited"
        : "unavailable";
  throw new ProviderError(provider, kind, `${url.pathname} responded ${response.status}`);
}

export async function requestJson<Schema extends z.ZodType>(
  provider: ProviderName,
  url: URL,
  schema: Schema,
  init?: RequestInit,
  options?: Options,
): Promise<z.output<Schema>> {
  const response = await request(provider, url, init, options);

  let body: unknown;
  try {
    body = await response.json();
  } catch (cause) {
    throw new ProviderError(
      provider,
      "invalid_response",
      `${url.pathname} did not answer in JSON`,
      {
        cause,
      },
    );
  }
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    throw new ProviderError(provider, "invalid_response", `unexpected data from ${url.pathname}`, {
      cause: parsed.error,
    });
  }
  return parsed.data;
}
