import { Link } from "expo-router";
import type { ReactNode } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { useTheme } from "@/lib/theme";
import { MEDIUM_LABELS, type TitleArt, titleHref } from "@/lib/titles";
import { Artwork } from "./artwork";
import { Text } from "./text";

type Props = {
  title: TitleArt & { releaseYear?: number | null };

  note?: ReactNode;
};

const ART_HEIGHT = 84;

const ART_COLUMN = 64;

export function TitleRow({ title, note }: Props) {
  const theme = useTheme();
  const kind = [MEDIUM_LABELS[title.type], title.releaseYear].filter(Boolean).join(" · ");
  return (
    <Link href={titleHref(title)} asChild>
      <Pressable accessibilityRole="link" accessibilityLabel={`${title.title}, ${kind}`}>
        {({ pressed }) => (
          <View
            style={[
              styles.row,
              { borderColor: theme.line },
              pressed && { backgroundColor: theme.surface },
            ]}
          >
            <View style={styles.art}>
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
