import { useQuery } from "@tanstack/react-query";
import { Link, useRouter } from "expo-router";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import { Artwork } from "@/components/artwork";
import { Button } from "@/components/button";
import { Screen } from "@/components/screen";
import { Section } from "@/components/section";
import { Empty, Failed, Loading } from "@/components/states";
import { Text } from "@/components/text";
import { TitleRow } from "@/components/title-row";
import { useTRPC } from "@/lib/api";
import { shortDate } from "@/lib/days";
import { MEDIUM_LABELS, titleHref } from "@/lib/titles";

export default function Home() {
  const trpc = useTRPC();
  const router = useRouter();
  const summary = useQuery(trpc.home.summary.queryOptions());
  const forYou = useQuery(
    trpc.recommendations.forYou.queryOptions(
      { types: [] },
      { enabled: (summary.data?.librarySize ?? 0) > 0 },
    ),
  );

  if (summary.isPending) return <Loading />;
  if (summary.isError) {
    return <Failed message="Couldn't load Home" onRetry={() => summary.refetch()} />;
  }

  const { inProgress, comingUp, ready, librarySize } = summary.data;
  const underWay = inProgress.lead ? [inProgress.lead, ...inProgress.others] : [];
  const picks = forYou.data?.picks.slice(0, 12) ?? [];

  return (
    <Screen
      title="Home"
      onRefresh={() => Promise.all([summary.refetch(), librarySize > 0 && forYou.refetch()])}
    >
      {librarySize === 0 ? (
        <Empty title="Your library is empty">
          <Text tone="fg2" style={{ textAlign: "center" }}>
            Add what you're watching, playing, and reading
          </Text>
          <Button
            label="Search for a title"
            kind="primary"
            onPress={() => router.navigate("/search")}
          />
        </Empty>
      ) : (
        <>
          <Section title="In progress" count={inProgress.total}>
            {underWay.length === 0 ? (
              <Text tone="fg2">Nothing in progress</Text>
            ) : (
              underWay.map((title) => (
                <TitleRow
                  key={title.mediaId}
                  title={title}
                  note={
                    title.progress &&
                    `${title.progress.watched} of ${title.progress.total} episodes`
                  }
                  figures
                />
              ))
            )}
          </Section>
          {picks.length > 0 && (
            <Section title="Top picks for you">
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.rail}
              >
                {picks.map((pick) => {
                  const width = pick.type === "tv" ? 196 : 112;
                  const height = pick.type === "tv" ? 110 : 162;
                  return (
                    <Link key={`${pick.type}:${pick.providerId}`} href={titleHref(pick)} asChild>
                      <Pressable
                        accessibilityRole="link"
                        accessibilityLabel={`${pick.title}, ${MEDIUM_LABELS[pick.type]}`}
                        style={({ pressed }) => [
                          styles.pick,
                          { width },
                          pressed && { opacity: 0.72 },
                        ]}
                      >
                        <View style={styles.pickArt}>
                          <Artwork title={pick} height={height} size="medium" />
                        </View>
                        <Text kind="small" numberOfLines={2} style={styles.pickTitle}>
                          {pick.title}
                        </Text>
                        {pick.releaseYear && (
                          <Text kind="mono" tone="fg3">
                            {pick.releaseYear}
                          </Text>
                        )}
                      </Pressable>
                    </Link>
                  );
                })}
              </ScrollView>
            </Section>
          )}
          {ready.length > 0 && (
            <Section title="Ready to watch">
              {ready.map((title) => (
                <TitleRow key={title.mediaId} title={title} note={`On ${title.service.name}`} />
              ))}
            </Section>
          )}
          {comingUp.length > 0 && (
            <Section title="Coming up">
              {comingUp.map((entry) => (
                <TitleRow
                  key={entry.title.mediaId}
                  title={entry.title}
                  note={
                    entry.kind === "episode"
                      ? `${shortDate(entry.date)} · S${entry.seasonNumber} E${entry.episodeNumber}`
                      : shortDate(entry.date)
                  }
                  figures
                />
              ))}
            </Section>
          )}
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  rail: { gap: 12, paddingVertical: 4 },
  pick: { gap: 6 },
  pickArt: { height: 162, justifyContent: "flex-end" },
  pickTitle: { fontWeight: "600" },
});
