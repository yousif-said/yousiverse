import { imageAt } from "@yousiverse/integrations/images";
import { Image } from "expo-image";
import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { INK_LIGHT, useTheme } from "@/lib/theme";
import { ratioOf, type TitleArt, toneOf } from "@/lib/titles";
import { Text } from "./text";

/** Each medium keeps its shape: a poster, a screen, a case, a book with a spine. */
const CORNERS = {
  movie: { borderRadius: 5 },
  tv: { borderRadius: 10 },
  game: { borderRadius: 11 },
  book: {
    borderTopLeftRadius: 2,
    borderBottomLeftRadius: 2,
    borderTopRightRadius: 7,
    borderBottomRightRadius: 7,
  },
} as const;

type Props = {
  title: TitleArt;
  /** The height it is drawn at; its width follows from its medium's shape. */
  height: number;
  size?: "small" | "medium" | "large";
};

/**
 * A title's artwork in its medium's own shape. Without a picture, or when the picture will not
 * load (a provider's image host can be down while the app is up), the title is set in type on
 * its own color.
 */
export function Artwork({ title, height, size = "medium" }: Props) {
  const theme = useTheme();
  const [failed, setFailed] = useState(false);
  const source = title.type === "tv" ? (title.backdropUrl ?? title.posterUrl) : title.posterUrl;
  const shown = source && !failed;
  const width = Math.round(height * ratioOf(title));

  return (
    <View
      style={[
        styles.art,
        CORNERS[title.type],
        {
          height,
          width,
          backgroundColor: toneOf(title) ?? theme.bgRaised,
          borderColor: theme.line,
        },
      ]}
    >
      {shown ? (
        <Image
          source={imageAt(source, size)}
          style={StyleSheet.absoluteFill}
          contentFit="cover"
          transition={150}
          recyclingKey={source}
          onError={() => setFailed(true)}
          accessible={false}
        />
      ) : (
        <Text
          kind="small"
          numberOfLines={4}
          style={[styles.name, { fontSize: Math.max(10, Math.min(15, width / 8)) }]}
        >
          {title.title}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  art: { overflow: "hidden", borderWidth: StyleSheet.hairlineWidth, justifyContent: "flex-end" },
  name: { color: INK_LIGHT, padding: 6, lineHeight: undefined },
});
