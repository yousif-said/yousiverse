import { useQuery } from "@tanstack/react-query";
import { useLocalSearchParams } from "expo-router";
import { ScrollView, StyleSheet, View } from "react-native";
import { Artwork } from "@/components/artwork";
import { LibraryActions } from "@/components/library-actions";
import { Section } from "@/components/section";
import { Empty, Failed, Loading } from "@/components/states";
import { Text } from "@/components/text";
import { TitleRow } from "@/components/title-row";
import { useTRPC } from "@/lib/api";
import { GUTTER } from "@/lib/theme";
import { isMediaType, MEDIUM_LABELS, type MediaType } from "@/lib/titles";

/**
 * A title's page: what it is, and its place in the signed-in person's library. Opening it
 * stores the title, as on the web, so it can be added and rated.
 */
export default function TitleScreen() {
  const { type, id } = useLocalSearchParams<{ type: string; id: string }>();
  if (!isMediaType(type)) return <Empty title="Not found." />;
  return <Title type={type} providerId={id} />;
}

function Title({ type, providerId }: { type: MediaType; providerId: string }) {
  const trpc = useTRPC();
  const input = { providerId };
  // One of the four runs; the others wait, so the hooks stay in the same order every render.
  const movie = useQuery(trpc.media.movie.queryOptions(input, { enabled: type === "movie" }));
  const show = useQuery(trpc.media.tvShow.queryOptions(input, { enabled: type === "tv" }));
  const game = useQuery(trpc.media.game.queryOptions(input, { enabled: type === "game" }));
  const book = useQuery(trpc.media.book.queryOptions(input, { enabled: type === "book" }));
  const asked = { movie, tv: show, game, book }[type];

  if (asked.isPending) return <Loading />;
  if (asked.isError) {
    return asked.error.data?.code === "NOT_FOUND" ? (
      <Empty title="Not found." />
    ) : (
      <Failed message="This title could not be loaded." onRetry={() => asked.refetch()} />
    );
  }

  const title = asked.data;
  if (!title.providerId) return <Empty title="Not found." />;
  const facts = [
    MEDIUM_LABELS[type],
    title.releaseYear,
    book.data?.authors.join(", "),
    title.genres.slice(0, 2).join(", "),
  ].filter(Boolean);

  return (
    <ScrollView contentContainerStyle={styles.content} contentInsetAdjustmentBehavior="automatic">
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
      <LibraryActions mediaId={title.id} type={type} />
      {title.overview && <Text tone="fg2">{title.overview}</Text>}
      <MoreLikeThis mediaId={title.id} />
    </ScrollView>
  );
}

/** How many similar titles the screen lists: a few to try next, not a page of them. */
const ALIKE_SHOWN = 6;

/** Titles like this one. Asked for after the screen shows; nothing is drawn until there are some. */
function MoreLikeThis({ mediaId }: { mediaId: string }) {
  const trpc = useTRPC();
  const alike = useQuery(trpc.recommendations.like.queryOptions({ mediaId }));
  const titles = alike.data?.titles.slice(0, ALIKE_SHOWN) ?? [];
  if (titles.length === 0) return null;
  return (
    <Section title="More like this">
      {titles.map((title) => (
        <TitleRow key={`${title.type}:${title.providerId}`} title={title} />
      ))}
    </Section>
  );
}

const styles = StyleSheet.create({
  content: { padding: GUTTER, paddingBottom: 48, gap: 22 },
  art: { alignItems: "center" },
  head: { gap: 8 },
});
