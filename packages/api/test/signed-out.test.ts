import { describe, expect, it } from "vitest";
import { appRouter } from "../src/root";
import { anonymous } from "./helpers";

const OPEN = ["alerts.unsubscribe", "catalog.preview", "home.wall"];

function procedureAt(path: string) {
  let found: unknown = anonymous;
  for (const part of path.split(".")) found = (found as Record<string, unknown>)[part];
  return found as (input?: unknown) => Promise<unknown>;
}

describe("without an account", () => {
  const paths = Object.keys(appRouter._def.procedures);

  it("knows every open procedure by name", () => {
    expect(paths).toEqual(expect.arrayContaining(OPEN));
  });

  it.each(paths.filter((path) => !OPEN.includes(path)))("refuses %s", async (path) => {
    await expect(procedureAt(path)()).rejects.toMatchObject({ code: "UNAUTHORIZED" });
  });
});
