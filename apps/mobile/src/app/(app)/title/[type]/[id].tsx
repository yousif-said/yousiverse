import { useQuery } from "@tanstack/react-query";
import { formatRating } from "@yousiverse/api/words";
import { useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { Linking, Pressable, RefreshControl, ScrollView, StyleSheet, View } from "react-native";
import { Artwork } from "@/components/artwork";
import { LibraryActions } from "@/components/library-actions";
import { Section } from "@/components/section";
import { Empty, Failed, Loading } from "@/components/states";
import { Text } from "@/components/text";
import { TitleRow } from "@/components/title-row";
import { useTRPC } from "@/lib/api";
import { GUTTER, RADIUS, useTheme } from "@/lib/theme";
import { isMediaType, MEDIUM_LABELS, type MediaType } from "@/lib/titles";

const todayIso = () => new Date().toISOString().slice(0, 10);
const OVERVIEW_LIMIT = 220;
const formatPrice = (cents: number | null) => (cents == null ? "" : `$${(cents / 100).toFixed(2)}`);

export default function TitleScreen() {
  const { type, id } = useLocalSearchParams<{ type: string; id: string }>();
  if (!isMediaType(type)) return <Empty title="Not found" />;
  return <Title type={type} providerId={id} />;
}

function Title({ type, providerId }: { type: MediaType; providerId: string }) {
  const trpc = useTRPC();
  const theme = useTheme();
  const [expanded, setExpanded] = useState(false);
  const input = { providerId };
  const movie = useQuery(trpc.media.movie.queryOptions(input, { enabled: type === "movie" }));
  const show = useQuery(trpc.media.tvShow.queryOptions(input, { enabled: type === "tv" }));
  const game = useQuery(trpc.media.game.queryOptions(input, { enabled: type === "game" }));
  const book = useQuery(trpc.media.book.queryOptions(input, { enabled: type === "book" }));
  const asked = { movie, tv: show, game, book }[type];

  if (asked.isPending) return <Loading />;
  if (asked.isError) {
    return asked.error.data?.code === "NOT_FOUND" ? (
      <Empty title="Not found" />
    ) : (
      <Failed message="Couldn't load this title" onRetry={() => asked.refetch()} />
    );
  }

  const title = asked.data;
  if (!title.providerId) return <Empty title="Not found" />;
  const unreleased = Boolean(title.releaseDate && title.releaseDate > todayIso());
  const facts = [
    MEDIUM_LABELS[type],
    title.releaseYear,
    book.data?.authors.join(", "),
    title.genres.slice(0, 2).join(", "),
  ].filter(Boolean);
  const overview = title.overview ?? "";
  const isLong = overview.length > OVERVIEW_LIMIT;

  return (
    <ScrollView
      contentContainerStyle={styles.content}
      contentInsetAdjustmentBehavior="automatic"
      refreshControl={
        <RefreshControl
          refreshing={asked.isRefetching}
          onRefresh={() => {
            void asked.refetch();
          }}
          tintColor={theme.fg2}
        />
      }
    >
      <View style={styles.art}>
        <Artwork
          title={{ ...title, type, providerId: title.providerId }}
          height={type === "tv" ? 190 : 300}
          size="large"
        />
      </View>
      <View style={styles.head}>
        <Text kind="display" accessibilityRole="header">
          {title.title}
        </Text>
        <Text kind="mono" tone="fg2">
          {facts.join(" · ")}
        </Text>
      </View>
      <LibraryActions mediaId={title.id} type={type} unreleased={unreleased} />
      <RatingsSummary mediaId={title.id} />
      {overview.length > 0 && (
        <View style={styles.overview}>
          <Text tone="fg2" numberOfLines={isLong && !expanded ? 4 : undefined}>
            {overview}
          </Text>
          {isLong && (
            <Pressable accessibilityRole="button" onPress={() => setExpanded((prev) => !prev)}>
              <Text kind="label">{expanded ? "Less" : "More"}</Text>
            </Pressable>
          )}
        </View>
      )}
      {(type === "movie" || type === "tv") && <WhereToWatch mediaId={title.id} />}
      {type === "game" && <GamePrices mediaId={title.id} />}
      <MoreLikeThis mediaId={title.id} />
    </ScrollView>
  );
}

function RatingsSummary({ mediaId }: { mediaId: string }) {
  const trpc = useTRPC();
  const theme = useTheme();
  const target = { mediaId };
  const summary = useQuery(trpc.ratings.summary.queryOptions({ target }));
  const following = useQuery(trpc.ratings.fromFollowing.queryOptions({ target }));
  const allCount = summary.data?.count ?? 0;
  const followValues = following.data ?? [];
  if (allCount === 0 && followValues.length === 0) return null;

  const followAvg =
    followValues.length > 0
      ? Math.round(followValues.reduce((sum, item) => sum + item.value, 0) / followValues.length)
      : null;

  return (
    <View style={[styles.ratingCard, { backgroundColor: theme.surface, borderColor: theme.line }]}>
      <View style={styles.ratingCol}>
        <Text kind="label" tone="fg3">
          Everyone
        </Text>
        <Text kind="heading">
          {summary.data?.average != null ? formatRating(summary.data.average) : "—"}
        </Text>
        <Text kind="mono" tone="fg3">
          {allCount} {allCount === 1 ? "rating" : "ratings"}
        </Text>
      </View>
      <View style={[styles.ratingDivider, { backgroundColor: theme.line }]} />
      <View style={styles.ratingCol}>
        <Text kind="label" tone="fg3">
          Following
        </Text>
        <Text kind="heading">{followAvg != null ? formatRating(followAvg) : "—"}</Text>
        <Text kind="mono" tone="fg3">
          {followValues.length} {followValues.length === 1 ? "rating" : "ratings"}
        </Text>
      </View>
    </View>
  );
}

function WhereToWatch({ mediaId }: { mediaId: string }) {
  const trpc = useTRPC();
  const theme = useTheme();
  const streaming = useQuery(trpc.availability.streaming.queryOptions({ mediaId }));
  const offers = streaming.data?.offers;
  if (!offers) return null;
  const subs = offers.filter((offer) => offer.kind === "subscription");
  const mine = subs.filter((offer) => offer.included);
  if (subs.length === 0) return null;

  return (
    <Section title="Where to watch">
      <View style={styles.chips}>
        {subs.slice(0, 8).map((offer) => (
          <View
            key={offer.id}
            style={[
              styles.chip,
              {
                backgroundColor: offer.included ? theme.fg : theme.surface,
                borderColor: offer.included ? theme.fg : theme.line,
              },
            ]}
          >
            <Text kind="small" style={{ color: offer.included ? theme.bg : theme.fg }}>
              {offer.service}
            </Text>
          </View>
        ))}
      </View>
      {mine.length === 0 && streaming.data?.subscriptionCount ? (
        <Text kind="small" tone="fg3" style={{ marginTop: 6 }}>
          Not on your subscriptions
        </Text>
      ) : null}
    </Section>
  );
}

function GamePrices({ mediaId }: { mediaId: string }) {
  const trpc = useTRPC();
  const theme = useTheme();
  const prices = useQuery(trpc.availability.gamePrices.queryOptions({ mediaId }));
  const deals = prices.data?.deals;
  if (!deals || deals.length === 0) return null;

  return (
    <Section title="PC prices">
      <View style={styles.chips}>
        {deals.slice(0, 6).map((deal) => (
          <Pressable
            key={deal.id}
            accessibilityRole="link"
            onPress={() => void Linking.openURL(deal.url)}
            style={({ pressed }) => [
              styles.chip,
              { backgroundColor: theme.surface, borderColor: theme.line },
              pressed && { opacity: 0.7 },
            ]}
          >
            <Text kind="small">
              {deal.shop} · {formatPrice(deal.priceCents)}
            </Text>
          </Pressable>
        ))}
      </View>
    </Section>
  );
}

const ALIKE_SHOWN = 6;
const CROSS_REASONS = {
  universe: "Same youniverse",
  creator: "Same creator",
  taste: "Similar taste",
} as const;

function MoreLikeThis({ mediaId }: { mediaId: string }) {
  const trpc = useTRPC();
  const alike = useQuery(trpc.recommendations.like.queryOptions({ mediaId }));
  const titles = alike.data?.titles.slice(0, ALIKE_SHOWN) ?? [];
  const cross = alike.data?.cross.slice(0, ALIKE_SHOWN) ?? [];
  if (titles.length === 0 && cross.length === 0) return null;
  return (
    <>
      {titles.length > 0 && (
        <Section title="More like this">
          {titles.map((title) => (
            <TitleRow key={`${title.type}:${title.providerId}`} title={title} />
          ))}
        </Section>
      )}
      {cross.length > 0 && (
        <Section title="Across media">
          {cross.map((title) => (
            <TitleRow
              key={`${title.type}:${title.providerId}`}
              title={title}
              note={
                <Text kind="small" tone="fg3">
                  {CROSS_REASONS[title.matchKind]}
                </Text>
              }
            />
          ))}
        </Section>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  content: { padding: GUTTER, paddingBottom: 48, gap: 22 },
  art: { alignItems: "center" },
  head: { gap: 8 },
  overview: { gap: 8, alignItems: "flex-start" },
  ratingCard: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: RADIUS.lg,
    borderWidth: StyleSheet.hairlineWidth,
    paddingVertical: 14,
    paddingHorizontal: 18,
  },
  ratingCol: { flex: 1, gap: 2 },
  ratingDivider: { width: StyleSheet.hairlineWidth, alignSelf: "stretch", marginHorizontal: 16 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: RADIUS.sm,
    borderWidth: StyleSheet.hairlineWidth,
  },
});
