import * as WebBrowser from "expo-web-browser";
import { Pressable, StyleSheet, View } from "react-native";
import { Screen } from "@/components/screen";
import { Section } from "@/components/section";
import { Text } from "@/components/text";
import { RADIUS, useTheme } from "@/lib/theme";

const SOURCES = [
  { name: "TMDB", url: "https://www.themoviedb.org" },
  { name: "IGDB", url: "https://www.igdb.com" },
  { name: "Open Library", url: "https://openlibrary.org" },
  { name: "Watchmode", url: "https://www.watchmode.com" },
  { name: "IsThereAnyDeal", url: "https://isthereanydeal.com" },
  { name: "Wikidata", url: "https://www.wikidata.org" },
] as const;

export default function Credits() {
  const theme = useTheme();
  return (
    <Screen title="Credits" pushed>
      <View style={[styles.lead, { backgroundColor: theme.surface, borderColor: theme.line }]}>
        <Text kind="heading">The Movie Database (TMDB)</Text>
        <Text tone="fg2">
          This product uses the TMDB API but is not endorsed or certified by TMDB.
        </Text>
      </View>
      <Section title="Data sources">
        <View style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.line }]}>
          {SOURCES.map((source, idx) => (
            <Pressable
              key={source.name}
              accessibilityRole="link"
              onPress={() => void WebBrowser.openBrowserAsync(source.url)}
              style={({ pressed }) => [
                styles.row,
                idx > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderColor: theme.line },
                pressed && { backgroundColor: theme.surface2 },
              ]}
            >
              <Text kind="title">{source.name}</Text>
              <Text kind="mono" tone="fg3">
                ↗
              </Text>
            </Pressable>
          ))}
        </View>
      </Section>
    </Screen>
  );
}

const styles = StyleSheet.create({
  lead: {
    borderRadius: RADIUS.lg,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 16,
    gap: 6,
  },
  card: {
    borderRadius: RADIUS.lg,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: "hidden",
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
});
