import { describe, expect, it } from "vitest";
import { errorReports, isFault } from "./error-reports";

describe("errorReports", () => {
  it("reports nothing when no address for reports is set, as in tests", () => {
    expect(errorReports.enabled).toBe(false);
  });

  it("sends errors only, with nothing about the person or their request", () => {
    expect(errorReports.tracesSampleRate).toBe(0);
    expect(errorReports.dataCollection).toEqual({
      userInfo: false,
      cookies: false,
      httpHeaders: false,
      httpBodies: [],
      urlQueryParams: false,
      databaseQueryData: false,
      stackFrameVariables: false,
    });
    expect(errorReports).not.toHaveProperty("integrations");
  });
});

describe("isFault", () => {
  it("counts only what nobody planned for", () => {
    expect(isFault("INTERNAL_SERVER_ERROR")).toBe(true);
    for (const meant of ["UNAUTHORIZED", "NOT_FOUND", "BAD_REQUEST", "TOO_MANY_REQUESTS"]) {
      expect(isFault(meant)).toBe(false);
    }
  });
});
