import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { statusLabel } from "@yousiverse/api/words";
import { useEffect, useState } from "react";
import { ScrollView, StyleSheet, TextInput, View } from "react-native";
import { Button } from "@/components/button";
import { Screen } from "@/components/screen";
import { Section } from "@/components/section";
import { Failed, Loading } from "@/components/states";
import { Text } from "@/components/text";
import { TitleRow } from "@/components/title-row";
import { useTRPC } from "@/lib/api";
import { FONT, RADIUS, useTheme } from "@/lib/theme";
import type { MediaType } from "@/lib/titles";

const PAUSE_MS = 350;

const PLURAL: Record<MediaType, string> = {
  movie: "Movies",
  tv: "TV shows",
  game: "Games",
  book: "Books",
};

const TYPES: { value: MediaType | undefined; label: string }[] = [
  { value: undefined, label: "All" },
  { value: "movie", label: "Movies" },
  { value: "tv", label: "TV" },
  { value: "game", label: "Games" },
  { value: "book", label: "Books" },
];

const SHELVES = [
  { value: "trending", label: "Trending" },
  { value: "acclaimed", label: "Acclaimed" },
  { value: "soon", label: "Upcoming" },
] as const;

type ShelfKind = (typeof SHELVES)[number]["value"];

export default function Search() {
  const trpc = useTRPC();
  const theme = useTheme();
  const [typed, setTyped] = useState("");
  const [query, setQuery] = useState("");
  const [type, setType] = useState<MediaType | undefined>();
  const [shelf, setShelf] = useState<ShelfKind>("trending");

  useEffect(() => {
    const trimmed = typed.trim();
    if (!trimmed) {
      setQuery("");
      return;
    }
    const waiting = setTimeout(() => setQuery(trimmed), PAUSE_MS);
    return () => clearTimeout(waiting);
  }, [typed]);

  const search = useQuery(
    trpc.catalog.search.queryOptions(
      { query, types: type ? [type] : undefined },
      { enabled: query.length > 0, placeholderData: keepPreviousData, staleTime: 5 * 60_000 },
    ),
  );
  const discover = useQuery(
    trpc.discover.shelf.queryOptions(
      { kind: shelf, type },
      { enabled: query.length === 0, staleTime: 5 * 60_000 },
    ),
  );
  const found = query ? search.data : undefined;

  return (
    <Screen title={query ? "Search" : "Discover"}>
      <TextInput
        accessibilityLabel="Search titles"
        value={typed}
        onChangeText={setTyped}
        placeholder="Movies, shows, games, books"
        placeholderTextColor={theme.fg3}
        autoCorrect={false}
        returnKeyType="search"
        clearButtonMode="while-editing"
        style={[
          styles.input,
          { color: theme.fg, borderColor: theme.lineStrong, backgroundColor: theme.surface },
        ]}
      />
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.chips}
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

      {!query ? (
        <>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chips}
          >
            {SHELVES.map((option) => (
              <Button
                key={option.value}
                label={option.label}
                selected={shelf === option.value}
                onPress={() => setShelf(option.value)}
              />
            ))}
          </ScrollView>
          {discover.isPending && <Loading />}
          {discover.isError && (
            <Failed message="Couldn't load titles" onRetry={() => discover.refetch()} />
          )}
          {discover.data && discover.data.titles.length > 0 && (
            <Section title={SHELVES.find((option) => option.value === shelf)?.label ?? "Discover"}>
              {discover.data.titles.map((title) => (
                <TitleRow
                  key={`${title.type}:${title.providerId}`}
                  title={title}
                  note={
                    title.status && (
                      <Text kind="small" tone="fg2">
                        {statusLabel(title.status, title.type)}
                      </Text>
                    )
                  }
                />
              ))}
            </Section>
          )}
          {discover.data?.incomplete && (
            <Text kind="small" tone="fg2">
              Some titles couldn't load
            </Text>
          )}
        </>
      ) : (
        <>
          {search.isPending && <Loading />}
          {search.isError && (
            <Failed message="Search isn't available" onRetry={() => search.refetch()} />
          )}
          {found && found.unavailable.length > 0 && (
            <Text kind="small" tone="fg2">
              Unavailable right now: {found.unavailable.map((each) => PLURAL[each]).join(", ")}
            </Text>
          )}
          {found && found.results.length === 0 && <Text tone="fg2">No results for “{query}”</Text>}
          {found && found.results.length > 0 && (
            <View>
              {found.results.map((title) => (
                <TitleRow
                  key={`${title.type}:${title.providerId}`}
                  title={title}
                  note={
                    title.status && (
                      <Text kind="small" tone="fg2">
                        {statusLabel(title.status, title.type)}
                      </Text>
                    )
                  }
                />
              ))}
            </View>
          )}
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  input: {
    minHeight: 48,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderRadius: RADIUS.md,
    fontFamily: FONT.sans,
    fontSize: 16,
  },
  chips: { gap: 8, paddingVertical: 2 },
});
