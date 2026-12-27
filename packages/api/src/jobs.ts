import { db } from "@yousiverse/db";
import { Inngest } from "inngest";
import { runAlertCheck } from "./alerts/check";
import { runCalendarRefresh } from "./calendar/refresh";
import { runCatalogUpkeep } from "./catalog/upkeep";
import { runDiscoverRefresh } from "./discover/shelves";
import type { StepRunner } from "./step-runner";

export const inngest = new Inngest({
  id: "yousiverse",
  isDev: process.env.NODE_ENV !== "production",
});

type InngestStep = { run: (name: string, work: () => Promise<unknown>) => Promise<unknown> };

const stepsOf =
  (step: InngestStep): StepRunner =>
  (name, work) =>
    step.run(name, work) as ReturnType<typeof work>;

export const checkAlerts = inngest.createFunction(
  {
    id: "check-alerts",
    triggers: [{ cron: "TZ=America/New_York 0 9 * * *" }],
    retries: 2,
    concurrency: 1,
  },
  ({ step }) => runAlertCheck(db, stepsOf(step)),
);

export const refreshCalendar = inngest.createFunction(
  {
    id: "refresh-calendar",
    triggers: [{ cron: "TZ=America/New_York 0 5 * * *" }],
    retries: 2,
    concurrency: 1,
  },
  ({ step }) => runCalendarRefresh(db, stepsOf(step)),
);

export const refreshDiscover = inngest.createFunction(
  {
    id: "refresh-discover",
    triggers: [{ cron: "TZ=America/New_York 0 4 * * *" }],
    retries: 2,
    concurrency: 1,
  },
  ({ step }) => runDiscoverRefresh(db, stepsOf(step)),
);

export const keepCatalogFresh = inngest.createFunction(
  {
    id: "keep-catalog-fresh",
    triggers: [{ cron: "TZ=America/New_York 0 3 * * *" }],
    retries: 2,
    concurrency: 1,
  },
  ({ step }) => runCatalogUpkeep(db, stepsOf(step)),
);

export const functions = [checkAlerts, refreshCalendar, refreshDiscover, keepCatalogFresh];
