import { Link } from "expo-router";
import type { ReactNode } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { useTheme } from "@/lib/theme";
import { MEDIUM_LABELS, type TitleArt, titleHref } from "@/lib/titles";
import { Artwork } from "./artwork";
import { Text } from "./text";

type Props = {
  title: TitleArt & { releaseYear?: number | null };
  /** What sits under the name beside the medium and year: a status, a rating. */
  note?: ReactNode;
};

const ART_HEIGHT = 84;
/** Artwork gets one column whatever its shape, so names line up down a list of mixed media. */
const ART_COLUMN = 64;

/** One title in a list: its artwork, its name, and what kind of thing it is. Opens its page. */
export function TitleRow({ title, note }: Props) {
  const theme = useTheme();
  const kind = [MEDIUM_LABELS[title.type], title.releaseYear].filter(Boolean).join(" · ");
  return (
    <Link href={titleHref(title)} asChild>
      <Pressable accessibilityRole="link" accessibilityLabel={`${title.title}, ${kind}`}>
        {/* The row's layout sits on a view of its own: `Link` replaces its child's style. */}
        {({ pressed }) => (
          <View
            style={[
              styles.row,
              { borderColor: theme.line },
              pressed && { backgroundColor: theme.surface },
            ]}
          >
            <View style={styles.art}>
              {/* A show's screen is drawn smaller, so it reads as large as a poster beside it. */}
              <Artwork
                title={title}
                height={title.type === "tv" ? ART_COLUMN / 1.778 : ART_HEIGHT}
                size="small"
              />
            </View>
            <View style={styles.words}>
              <Text kind="title" numberOfLines={2}>
                {title.title}
              </Text>
              <Text kind="mono" tone="fg3">
                {kind}
              </Text>
              {note}
            </View>
          </View>
        )}
      </Pressable>
    </Link>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    paddingVertical: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  art: { width: ART_COLUMN, alignItems: "center" },
  words: { flex: 1, gap: 3 },
});
