import { ImageResponse } from "next/og";
import { logoSvg } from "@/lib/logo";

export function GET() {
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        gap: 28,
        background: "linear-gradient(160deg, #15131d 0%, #0b0b0d 55%, #0d1218 100%)",
        color: "#f4f1ea",
      }}
    >
      {/* biome-ignore lint/performance/noImgElement: drawn into a picture, not served to a browser. */}
      <img
        src={`data:image/svg+xml;utf8,${encodeURIComponent(logoSvg({ stroke: 3.6, aura: 8.8 }))}`}
        width={260}
        height={260}
        alt=""
      />
      <div style={{ fontSize: 92, letterSpacing: -3 }}>Yousiverse</div>
      <div style={{ fontSize: 34, opacity: 0.7 }}>
        Everything you watch, play, and read. Your youniverse.
      </div>
    </div>,
    { width: 1200, height: 630 },
  );
}
