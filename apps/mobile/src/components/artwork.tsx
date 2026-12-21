import { imageAt } from "@yousiverse/integrations/images";
import { Image } from "expo-image";
import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { INK_LIGHT, useTheme } from "@/lib/theme";
import { ratioOf, type TitleArt, toneOf } from "@/lib/titles";
import { Text } from "./text";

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
  height: number;
  size?: "small" | "medium" | "large";
};

export function Artwork({ title, height, size = "medium" }: Props) {
  const theme = useTheme();
  const [failedSource, setFailedSource] = useState<string | null>(null);
  const source = title.type === "tv" ? (title.backdropUrl ?? title.posterUrl) : title.posterUrl;
  const shown = source && failedSource !== source;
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
        <>
          <Image
            source={imageAt(source, size)}
            style={StyleSheet.absoluteFill}
            contentFit="cover"
            transition={150}
            recyclingKey={source}
            onError={() => setFailedSource(source)}
            accessible={false}
          />
          {title.type === "tv" && (
            <View style={styles.tvScrim}>
              <Text
                kind="small"
                numberOfLines={2}
                style={[styles.tvName, { fontSize: Math.max(9.5, Math.min(14, width / 11)) }]}
              >
                {title.title}
              </Text>
            </View>
          )}
        </>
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
  tvScrim: {
    paddingHorizontal: 6,
    paddingTop: 14,
    paddingBottom: 5,
    backgroundColor: "rgba(11, 11, 13, 0.56)",
  },
  tvName: { color: INK_LIGHT, fontWeight: "600", lineHeight: undefined },
});
