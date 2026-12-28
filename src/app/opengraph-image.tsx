import { ImageResponse } from "next/og";

// Static export: rendered once into a PNG at build time.
export const dynamic = "force-static";
export const alt = "Kutumb City, Mirzapur: interactive township map";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpengraphImage() {
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        background: "#0f1419",
        color: "#fcd34d",
      }}
    >
      <div style={{ fontSize: 96, fontWeight: 700, letterSpacing: 8 }}>KUTUMB CITY</div>
      <div style={{ marginTop: 24, fontSize: 40, color: "#e2e8f0" }}>Mirzapur · Interactive Township Map</div>
    </div>,
    size,
  );
}
