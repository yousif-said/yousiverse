import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { statusLabel } from "@yousiverse/api/words";
import { useEffect, useState } from "react";
import { StyleSheet, TextInput, View } from "react-native";
import { Screen } from "@/components/screen";
import { Loading } from "@/components/states";
import { Text } from "@/components/text";
import { TitleRow } from "@/components/title-row";
import { useTRPC } from "@/lib/api";
import { FONT, RADIUS, useTheme } from "@/lib/theme";
import { MEDIUM_LABELS } from "@/lib/titles";

/** How long typing must pause before the providers are asked, so each letter is not a search. */
const PAUSE_MS = 350;

/** Finds titles across every medium at once, as the web's search does. */
export default function Search() {
  const trpc = useTRPC();
  const theme = useTheme();
  const [typed, setTyped] = useState("");
  const [query, setQuery] = useState("");

  useEffect(() => {
    const waiting = setTimeout(() => setQuery(typed.trim()), PAUSE_MS);
    return () => clearTimeout(waiting);
  }, [typed]);

  const search = useQuery(
    trpc.catalog.search.queryOptions(
      { query },
      { enabled: query.length > 0, placeholderData: keepPreviousData, staleTime: 5 * 60_000 },
    ),
  );
  const found = query ? search.data : undefined;

  return (
    <Screen title="Search">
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
      {query && search.isPending && <Loading />}
      {query && search.isError && (
        <Text tone="warn" accessibilityRole="alert">
          Search is not answering. Try again in a moment.
        </Text>
      )}
      {found && found.unavailable.length > 0 && (
        <Text kind="small" tone="fg2">
          Missing for now: {found.unavailable.map((type) => MEDIUM_LABELS[type]).join(", ")}.
        </Text>
      )}
      {found && found.results.length === 0 && <Text tone="fg2">Nothing found.</Text>}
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
});
