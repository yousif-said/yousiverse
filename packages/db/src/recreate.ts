import { env } from "./env";
import { recreateTestDatabase } from "./testing";

await recreateTestDatabase(env.DATABASE_URL);
