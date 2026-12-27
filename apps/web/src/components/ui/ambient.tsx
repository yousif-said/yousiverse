import { imageAt } from "@yousiverse/integrations/images";
import type { CSSProperties } from "react";
import { type Tone, toneStyle } from "@/lib/titles";

type Props = {
  src: string | null | undefined;
  /** Whose color a touch screen shows in place of the blurred picture. */
  tone?: Tone | null;
};

export function Ambient({ src, tone }: Props) {
  if (!src) return null;
  return (
    <div className="ambient" aria-hidden="true">
      <div
        className="ambient__img"
        style={
          {
            ...toneStyle(tone),
            "--picture": `url("${imageAt(src, "small")}")`,
          } as CSSProperties
        }
      />
    </div>
  );
}
