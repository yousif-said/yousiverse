import { describe, expect, it } from "vitest";
import { appRouter } from "../src/root";
import { anonymous } from "./helpers";

/** The only things someone without an account may ask for. */
const OPEN = ["alerts.unsubscribe", "catalog.preview", "home.wall"];

/** Follows a dotted name, such as `library.save`, to the procedure it names. */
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

  // The session is checked before the input is read, so no input needs to be made up.
  it.each(paths.filter((path) => !OPEN.includes(path)))("refuses %s", async (path) => {
    await expect(procedureAt(path)()).rejects.toMatchObject({ code: "UNAUTHORIZED" });
  });
});
