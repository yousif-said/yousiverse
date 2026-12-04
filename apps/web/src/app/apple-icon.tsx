import { ImageResponse } from "next/og";
import { logoSvg } from "@/lib/logo";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

/** The icon a phone shows when the site is kept on its home screen. */
export default function AppleIcon() {
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: "#0b0b0d",
      }}
    >
      {/* biome-ignore lint/performance/noImgElement: drawn into a picture, not served to a browser. */}
      <img
        src={`data:image/svg+xml;utf8,${encodeURIComponent(logoSvg())}`}
        width={156}
        height={156}
        alt=""
      />
    </div>,
    size,
  );
}
