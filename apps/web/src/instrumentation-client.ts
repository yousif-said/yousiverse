import * as Sentry from "@sentry/nextjs";
import { errorReports } from "@/lib/error-reports";

// Errors in the browser. Session Replay and the feedback widget are left out on purpose.
Sentry.init(errorReports);
