import { Link } from "expo-router";
import type { ReactNode } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { useTheme } from "@/lib/theme";
import { MEDIUM_LABELS, type TitleArt, titleHref, yearOf } from "@/lib/titles";
import { Artwork } from "./artwork";
import { Text } from "./text";

type Props = {
  title: TitleArt & { releaseYear?: number | null };
  note?: string | null;
  /** Figures and dates are set in the mono type, as on the web. */
  figures?: boolean;
  /** Anything with a control of its own: inside the row, VoiceOver could not reach it. */
  below?: ReactNode;
};

const ART_HEIGHT = 94;
const ART_COLUMN = 70;
const GAP = 14;

export function TitleRow({ title, note, figures = false, below }: Props) {
  const theme = useTheme();
  const kind = [MEDIUM_LABELS[title.type], yearOf(title)].filter(Boolean).join(" · ");
  return (
    <View style={[styles.line, { borderColor: theme.line }]}>
      <Link href={titleHref(title)} asChild>
        <Pressable
          accessibilityRole="link"
          accessibilityLabel={[title.title, kind.replace(" · ", ", "), note]
            .filter(Boolean)
            .join(", ")}
        >
          {({ pressed }) => (
            <View style={[styles.row, pressed && { backgroundColor: theme.surface }]}>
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
                <View style={styles.meta}>
                  <View style={[styles.dot, { backgroundColor: theme[title.type] }]} />
                  <Text kind="mono" tone="fg3">
                    {kind}
                  </Text>
                </View>
                {note && (
                  <Text kind={figures ? "mono" : "small"} tone="fg2">
                    {note}
                  </Text>
                )}
              </View>
            </View>
          )}
        </Pressable>
      </Link>
      {below && <View style={styles.below}>{below}</View>}
    </View>
  );
}

const styles = StyleSheet.create({
  line: { borderTopWidth: StyleSheet.hairlineWidth },
  row: { flexDirection: "row", alignItems: "center", gap: GAP, paddingVertical: 12 },
  art: { width: ART_COLUMN, alignItems: "center" },
  words: { flex: 1, gap: 4 },
  meta: { flexDirection: "row", alignItems: "center", gap: 6 },
  dot: { width: 7, height: 7, borderRadius: 4 },
  below: { gap: 6, paddingBottom: 12, paddingLeft: ART_COLUMN + GAP },
});
