import { describe, expect, it } from "vitest";
import { routeFromPush } from "../src/lib/route-from-push";

describe("routeFromPush", () => {
  it("opens the notifications tab or a title", () => {
    expect(routeFromPush({ path: "/notifications" })).toBe("/notifications");
    expect(routeFromPush({ path: "/games/1942" })).toEqual({
      pathname: "/title/[type]/[id]",
      params: { type: "game", id: "1942" },
    });
  });

  it("goes nowhere for anything else", () => {
    expect(routeFromPush({ path: "/admin" })).toBeNull();
    expect(routeFromPush({ path: "/movies/1/2" })).toBeNull();
    expect(routeFromPush(null)).toBeNull();
  });
});
