import { Text as NativeText, type TextProps } from "react-native";
import { FONT, useTheme } from "@/lib/theme";

type Kind = "display" | "heading" | "title" | "body" | "small" | "label" | "mono";

const KINDS: Record<Kind, { fontFamily: string; fontSize: number; lineHeight: number }> = {
  display: { fontFamily: FONT.display, fontSize: 34, lineHeight: 38 },
  heading: { fontFamily: FONT.display, fontSize: 24, lineHeight: 28 },
  title: { fontFamily: FONT.sansBold, fontSize: 16, lineHeight: 21 },
  body: { fontFamily: FONT.sans, fontSize: 16, lineHeight: 23 },
  small: { fontFamily: FONT.sans, fontSize: 13.5, lineHeight: 19 },
  label: { fontFamily: FONT.sansBold, fontSize: 12.5, lineHeight: 16 },
  mono: { fontFamily: FONT.mono, fontSize: 13, lineHeight: 18 },
};

type Props = TextProps & {
  kind?: Kind;
  /** How strongly it reads: the main ink, or one of the two quieter ones. */
  tone?: "fg" | "fg2" | "fg3" | "warn";
};

/** All type in the app: serif for stories, sans for the interface, mono for measurements. */
export function Text({ kind = "body", tone = "fg", style, ...props }: Props) {
  const theme = useTheme();
  return <NativeText {...props} style={[KINDS[kind], { color: theme[tone] }, style]} />;
}
