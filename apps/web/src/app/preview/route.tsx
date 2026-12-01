import { ImageResponse } from "next/og";

const ARM =
  "M14.02 11.97 L14.46 11.65 L14.88 11.46 L15.37 11.35 L15.93 11.34 L16.54 11.44 L17.18 11.67 L17.81 12.05 L18.42 12.57 L18.96 13.24 L19.41 14.06 L19.74 15.02 L19.90 16.09 L19.87 17.25 L19.63 18.47 L19.14 19.71 L18.40 20.93 L17.40 22.07 L16.14 23.09 L14.63 23.93 L12.89 24.52 L10.95 24.84 L8.85 24.81 L8.83 25.31 L10.98 25.44 L13.04 25.21 L14.93 24.68 L16.62 23.87 L18.08 22.84 L19.29 21.63 L20.23 20.31 L20.90 18.91 L21.32 17.48 L21.48 16.07 L21.40 14.71 L21.11 13.44 L20.64 12.28 L20.00 11.26 L19.23 10.39 L18.36 9.69 L17.42 9.16 L16.44 8.81 L15.44 8.62 L14.46 8.60 L13.51 8.74 L12.73 8.94Z";
const ARM_COLORS = ["#ff7566", "#62adff", "#b796ff", "#f2c14e"];
const GALAXY = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 28 28">${ARM_COLORS.map(
  (color, index) => `<path d="${ARM}" fill="${color}" transform="rotate(${index * 90} 14 14)"/>`,
).join("")}<circle cx="14" cy="14" r="2.1" fill="#f4f1ea"/></svg>`;

/**
 * The picture a shared link shows when the page has no artwork of its own: the galaxy and the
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
        src={`data:image/svg+xml;utf8,${encodeURIComponent(GALAXY)}`}
        width={200}
        height={200}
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
