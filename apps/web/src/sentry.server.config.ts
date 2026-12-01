import * as Sentry from "@sentry/nextjs";
import { errorReports } from "@/lib/error-reports";

Sentry.init(errorReports);
