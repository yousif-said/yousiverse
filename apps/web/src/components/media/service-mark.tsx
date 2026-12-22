import type { CSSProperties } from "react";
import { hueOf } from "@/lib/hue";
import { SERVICE_LOGOS } from "@/lib/service-logos";
import { storeGlyph } from "@/lib/store-glyphs";

type Props = {
  name: string;
  logoUrl?: string | null;
};

function ownCopy(logoUrl: string): string {
  const file = logoUrl.slice(logoUrl.lastIndexOf("/") + 1);
  return logoUrl.startsWith("https://cdn.watchmode.com/") && SERVICE_LOGOS.has(file)
    ? `/services/${file}`
    : logoUrl;
}

export function ServiceMark({ name, logoUrl }: Props) {
  if (logoUrl) {
    return (
      <span className="svc__mark svc__mark--logo" aria-hidden="true">
        {/* biome-ignore lint/performance/noImgElement: a 100px logo, the app's own copy or the provider's; Next's optimizer would only add cost. */}
        <img src={ownCopy(logoUrl)} alt="" loading="lazy" decoding="async" />
      </span>
    );
  }

  const glyph = storeGlyph(name);
  if (glyph) {
    return (
      <span className="svc__mark" aria-hidden="true" style={{ background: glyph.color }}>
        <svg viewBox="0 0 24 24" fill={glyph.ink ?? "#fff"} aria-hidden="true">
          {glyph.parts ? (
            glyph.parts.map((part) => <path key={part.ink} d={part.path} fill={part.ink} />)
          ) : (
            <path d={glyph.path} />
          )}
        </svg>
      </span>
    );
  }

  return (
    <span className="svc__mark" aria-hidden="true" style={{ "--h": hueOf(name) } as CSSProperties}>
      {name
        .replace(/^the\s+/i, "")
        .slice(0, 1)
        .toUpperCase()}
    </span>
  );
}
