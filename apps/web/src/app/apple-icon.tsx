import { ImageResponse } from "next/og";
import { logoSvg } from "@/lib/logo";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function AppleIcon() {
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        // An iPhone paints anything see-through black.
        background: "#f3f2ee",
      }}
    >
      {/* biome-ignore lint/performance/noImgElement: drawn into a picture, not served to a browser. */}
      <img
        src={`data:image/svg+xml;utf8,${encodeURIComponent(logoSvg({ stroke: 4.5, aura: 10.5, glass: false }))}`}
        width={152}
        height={152}
        alt=""
      />
    </div>,
    size,
  );
}
