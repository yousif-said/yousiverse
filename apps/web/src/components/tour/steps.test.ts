import { existsSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { TOUR_STEPS } from "./steps";

const app = fileURLToPath(new URL("../../app", import.meta.url));

/** A page at the address itself, or one for any value of its last part (`settings/[section]`). */
function hasPage(href: string) {
  if (existsSync(`${app}${href}/page.tsx`)) return true;
  const parent = `${app}${href.slice(0, href.lastIndexOf("/"))}`;
  return (
    existsSync(parent) &&
    readdirSync(parent).some(
      (name) => name.startsWith("[") && existsSync(`${parent}/${name}/page.tsx`),
    )
  );
}

describe("TOUR_STEPS", () => {
  it("has a handful of steps, each with its own anchor", () => {
    expect(TOUR_STEPS.length).toBeGreaterThanOrEqual(6);
    expect(TOUR_STEPS.length).toBeLessThanOrEqual(11);
    expect(new Set(TOUR_STEPS.map((step) => step.id)).size).toBe(TOUR_STEPS.length);
  });

  it("sends every Try it to a page that exists", () => {
    for (const step of TOUR_STEPS) {
      if (step.tryIt) expect(hasPage(step.tryIt.href), step.tryIt.href).toBe(true);
    }
  });
});
