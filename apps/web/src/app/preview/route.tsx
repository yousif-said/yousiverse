import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { ImageResponse } from "next/og";

const logoPath = existsSync(join(process.cwd(), "public/logo.png"))
  ? join(process.cwd(), "public/logo.png")
  : join(process.cwd(), "apps/web/public/logo.png");
const LOGO_DATA_URI = `data:image/png;base64,${readFileSync(logoPath).toString("base64")}`;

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
      <img src={LOGO_DATA_URI} width={280} height={280} style={{ borderRadius: 56 }} alt="" />
      <div style={{ fontSize: 92, letterSpacing: -3 }}>Yousiverse</div>
      <div style={{ fontSize: 34, opacity: 0.7 }}>
        Everything you watch, play, and read. One universe.
      </div>
    </div>,
    { width: 1200, height: 630 },
  );
}
