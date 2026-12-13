import {
  boolean,
  index,
  integer,
  pgEnum,
  pgTable,
  text,
  timestamp,
  unique,
  uuid,
} from "drizzle-orm/pg-core";
import { users } from "./auth";
import { media } from "./media";

export const offerKinds = ["subscription", "free", "tv_provider", "rent", "buy"] as const;
export type OfferKind = (typeof offerKinds)[number];

export const offerKind = pgEnum("offer_kind", offerKinds);

export const streamingServices = pgTable("streaming_services", {
  id: uuid().primaryKey().defaultRandom(),
  watchmodeId: integer().notNull().unique(),
  name: text().notNull(),

  logoUrl: text(),

  subscription: boolean().notNull().default(false),

  rank: integer(),

  listedAt: timestamp({ withTimezone: true }),
});

export const userSubscriptions = pgTable(
  "user_subscriptions",
  {
    id: uuid().primaryKey().defaultRandom(),
    userId: text()
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    serviceId: uuid()
      .notNull()
      .references(() => streamingServices.id, { onDelete: "cascade" }),
    createdAt: timestamp({ withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [unique().on(table.userId, table.serviceId)],
);

export const streamingOffers = pgTable(
  "streaming_offers",
  {
    id: uuid().primaryKey().defaultRandom(),
    mediaId: uuid()
      .notNull()
      .references(() => media.id, { onDelete: "cascade" }),
    serviceId: uuid()
      .notNull()
      .references(() => streamingServices.id, { onDelete: "cascade" }),
    kind: offerKind().notNull(),

    priceCents: integer(),
    url: text().notNull(),
  },
  (table) => [unique().on(table.mediaId, table.serviceId, table.kind), index().on(table.serviceId)],
);

export const availabilityChecks = pgTable("availability_checks", {
  mediaId: uuid()
    .primaryKey()
    .references(() => media.id, { onDelete: "cascade" }),
  checkedAt: timestamp({ withTimezone: true }).notNull(),

  lowestPriceCents: integer(),
});

export const gameDeals = pgTable(
  "game_deals",
  {
    id: uuid().primaryKey().defaultRandom(),
    mediaId: uuid()
      .notNull()
      .references(() => media.id, { onDelete: "cascade" }),
    shop: text().notNull(),
    priceCents: integer().notNull(),

    regularPriceCents: integer().notNull(),
    url: text().notNull(),
  },
  (table) => [unique().on(table.mediaId, table.shop)],
);
