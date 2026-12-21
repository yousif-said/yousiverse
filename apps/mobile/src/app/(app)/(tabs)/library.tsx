import { useQuery } from "@tanstack/react-query";
import { formatRating, SHELF_ORDER, STATUS_LABELS } from "@yousiverse/api/words";
import { useRouter } from "expo-router";
import { useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { Button } from "@/components/button";
import { Screen } from "@/components/screen";
import { Section } from "@/components/section";
import { Sheet } from "@/components/sheet";
import { Empty, Failed, Loading } from "@/components/states";
import { Text } from "@/components/text";
import { TitleRow } from "@/components/title-row";
import { useTRPC } from "@/lib/api";
import type { MediaType } from "@/lib/titles";

const TYPES: { value: MediaType | undefined; label: string }[] = [
  { value: undefined, label: "All" },
  { value: "movie", label: "Movies" },
  { value: "tv", label: "TV" },
  { value: "game", label: "Games" },
  { value: "book", label: "Books" },
];

const SORTS = [
  { value: "recent", label: "Recent" },
  { value: "rating", label: "Rating" },
  { value: "title", label: "A–Z" },
] as const;

type Sort = (typeof SORTS)[number]["value"];

export default function Library() {
  const trpc = useTRPC();
  const router = useRouter();
  const [type, setType] = useState<MediaType | undefined>();
  const [sort, setSort] = useState<Sort>("recent");
  const [sortOpen, setSortOpen] = useState(false);
  const [perStatus, setPerStatus] = useState(60);

  const library = useQuery(trpc.library.list.queryOptions({ type, sort, perStatus }));

  if (library.isPending) return <Loading />;
  if (library.isError) {
    return <Failed message="Couldn't load your library" onRetry={() => library.refetch()} />;
  }

  const { entries, counts, more } = library.data;
  const total = counts.reduce((sum, row) => sum + row.count, 0);
  const countOf = (status: (typeof SHELF_ORDER)[number]) =>
    counts
      .filter((row) => row.status === status && (!type || row.type === type))
      .reduce((sum, row) => sum + row.count, 0);
  const sortLabel = SORTS.find((option) => option.value === sort)?.label ?? "Recent";

  return (
    <Screen title="Library" refreshing={library.isRefetching} onRefresh={() => library.refetch()}>
      {total === 0 ? (
        <Empty title="Your library is empty">
          <Button
            label="Search for a title"
            kind="primary"
            onPress={() => router.navigate("/search")}
          />
        </Empty>
      ) : (
        <>
          <View style={styles.controls}>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.chips}
              style={styles.chipsScroll}
            >
              {TYPES.map((option) => (
                <Button
                  key={option.label}
                  label={option.label}
                  selected={type === option.value}
                  onPress={() => setType(option.value)}
                />
              ))}
            </ScrollView>
            <Button label={`Sort: ${sortLabel}`} onPress={() => setSortOpen(true)} />
          </View>
          {entries.length === 0 ? (
            <Empty title="Nothing matches this filter" />
          ) : (
            SHELF_ORDER.map((status) => {
              const shelf = entries.filter((entry) => entry.status === status);
              if (shelf.length === 0) return null;
              return (
                <Section key={status} title={STATUS_LABELS[status]} count={countOf(status)}>
                  {shelf.map((entry) => (
                    <TitleRow
                      key={entry.mediaId}
                      title={entry}
                      note={
                        entry.rating != null && (
                          <Text kind="mono" tone="fg2">
                            Rated {formatRating(entry.rating)}
                          </Text>
                        )
                      }
                    />
                  ))}
                  {more.includes(status) && (
                    <View style={styles.more}>
                      <Button label="Show more" onPress={() => setPerStatus((n) => n + 60)} />
                    </View>
                  )}
                </Section>
              );
            })
          )}
          <Sheet open={sortOpen} onClose={() => setSortOpen(false)} title="Sort">
            <View style={styles.sortSheet}>
              {SORTS.map((option) => (
                <Button
                  key={option.value}
                  label={option.label}
                  selected={sort === option.value}
                  onPress={() => {
                    setSort(option.value);
                    setSortOpen(false);
                  }}
                />
              ))}
            </View>
          </Sheet>
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  controls: { flexDirection: "row", alignItems: "center", gap: 10 },
  chipsScroll: { flex: 1 },
  chips: { gap: 8, paddingVertical: 2 },
  sortSheet: { gap: 10 },
  more: { paddingTop: 10 },
});
