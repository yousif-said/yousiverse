import { ImageResponse } from "next/og";
import { logoSvg } from "@/lib/logo";

/**
 * The picture a shared link shows when the page has no artwork of its own: the logo and the
 * name on the night background. Title, list, and universe pages show their own artwork instead.
 */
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
        src={`data:image/svg+xml;utf8,${encodeURIComponent(logoSvg())}`}
        width={240}
        height={240}
        alt=""
      />
      <div style={{ fontSize: 92, letterSpacing: -3 }}>Yousiverse</div>
      <div style={{ fontSize: 34, opacity: 0.7 }}>
        Everything you watch, play, and read. One universe.
      </div>
    </div>,
    { width: 1200, height: 630 },
  );
}
