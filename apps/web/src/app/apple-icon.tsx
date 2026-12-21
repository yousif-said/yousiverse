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
        background: "#0b0c10",
      }}
    >
      {/* biome-ignore lint/performance/noImgElement: drawn into a picture, not served to a browser. */}
      <img
        src={`data:image/svg+xml;utf8,${encodeURIComponent(logoSvg())}`}
        width={172}
        height={172}
        alt=""
      />
    </div>,
    size,
  );
}
