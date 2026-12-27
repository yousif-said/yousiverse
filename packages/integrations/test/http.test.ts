import { afterEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { requestJson } from "../src/http";

const url = new URL("https://provider.example/items/1?api_key=secret");
const schema = z.object({ id: z.number() });

function respondWith(response: Response | Error) {
  vi.stubEnv("PROVIDER_FIXTURES", "false");
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => {
      if (response instanceof Error) throw response;
      return response;
    }),
  );
}

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("requestJson", () => {
  it("returns validated data", async () => {
    respondWith(Response.json({ id: 1, extra: true }));
    expect(await requestJson("tmdb", url, schema)).toEqual({ id: 1 });
  });

  it.each([
    [404, "not_found"],
    [500, "unavailable"],
  ])("maps HTTP %i to %s", async (status, kind) => {
    respondWith(Response.json({}, { status }));
    await expect(requestJson("tmdb", url, schema)).rejects.toMatchObject({ kind });
  });

  describe("when a provider says to slow down", () => {
    function respondInTurn(...responses: Response[]) {
      vi.useFakeTimers();
      vi.stubEnv("PROVIDER_FIXTURES", "false");
      const send = vi.fn(async () => responses.shift() ?? Response.json({ id: 1 }));
      vi.stubGlobal("fetch", send);
      return send;
    }
    const busy = (status: number, retryAfter?: string) =>
      Response.json({}, { status, headers: retryAfter ? { "retry-after": retryAfter } : {} });

    it("waits as long as it asks, then tries once more", async () => {
      const send = respondInTurn(busy(429, "3"));
      const answer = requestJson("tmdb", url, schema);
      await vi.advanceTimersByTimeAsync(2900);
      expect(send).toHaveBeenCalledTimes(1);
      await vi.advanceTimersByTimeAsync(200);
      expect(await answer).toEqual({ id: 1 });
      expect(send).toHaveBeenCalledTimes(2);
    });

    it("gives up after the second refusal", async () => {
      const send = respondInTurn(busy(429), busy(429));
      const answer = requestJson("tmdb", url, schema).catch((error: unknown) => error);
      await vi.advanceTimersByTimeAsync(2000);
      expect(await answer).toMatchObject({ kind: "rate_limited" });
      expect(send).toHaveBeenCalledTimes(2);
    });

    it("does not keep anyone waiting for a long pause", async () => {
      const send = respondInTurn(busy(429, "60"));
      await expect(requestJson("tmdb", url, schema)).rejects.toMatchObject({
        kind: "rate_limited",
      });
      expect(send).toHaveBeenCalledTimes(1);
    });

    it("never sends an email twice when its answer was lost", async () => {
      const send = respondInTurn(busy(503));
      await expect(requestJson("resend", url, schema)).rejects.toMatchObject({
        kind: "unavailable",
      });
      expect(send).toHaveBeenCalledTimes(1);
    });
  });

  it("starts no more requests in a second than a provider allows", async () => {
    vi.useFakeTimers();
    vi.stubEnv("PROVIDER_FIXTURES", "false");
    const send = vi.fn(async () => Response.json({ id: 1 }));
    vi.stubGlobal("fetch", send);

    const answers = Promise.all(Array.from({ length: 9 }, () => requestJson("igdb", url, schema)));
    await vi.advanceTimersByTimeAsync(900);
    expect(send).toHaveBeenCalledTimes(4);
    await vi.advanceTimersByTimeAsync(1000);
    expect(send).toHaveBeenCalledTimes(8);
    await vi.advanceTimersByTimeAsync(1000);
    expect(await answers).toHaveLength(9);
  });

  it("reports a network failure as unavailable", async () => {
    respondWith(new TypeError("fetch failed"));
    await expect(requestJson("tmdb", url, schema)).rejects.toMatchObject({ kind: "unavailable" });
  });

  it("rejects data that does not match the schema", async () => {
    respondWith(Response.json({ id: "one" }));
    await expect(requestJson("tmdb", url, schema)).rejects.toMatchObject({
      kind: "invalid_response",
    });
  });

  it("rejects an answer that is not JSON, as a provider error like any other", async () => {
    respondWith(new Response("<html>Bad gateway</html>"));
    await expect(requestJson("tmdb", url, schema)).rejects.toMatchObject({
      name: "ProviderError",
      kind: "invalid_response",
    });
  });

  it("keeps credentials in the query string out of error messages", async () => {
    respondWith(Response.json({}, { status: 500 }));
    const error = await requestJson("tmdb", url, schema).catch((caught: Error) => caught);
    expect((error as Error).message).not.toContain("secret");
  });
});
