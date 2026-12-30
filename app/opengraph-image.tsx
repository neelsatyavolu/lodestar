import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { PreviewArc, PreviewMark } from "@/components/preview-art";

// The link preview (iMessage, Slack, social). Built at deploy time in the
// app's own look (DESIGN.md): the headline, and the bearing line with its star.

export const alt = "Lodestar: lower fares from sellers you can trust";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const INK = "#F1F4F7";
const MUTE = "#929BA6";
const ACCENT = "#86A9FF";

export default async function Image() {
  const [semibold, regular] = await Promise.all([
    readFile(join(process.cwd(), "assets/fonts/Figtree-SemiBold.ttf")),
    readFile(join(process.cwd(), "assets/fonts/Figtree-Regular.ttf")),
  ]);
  return new ImageResponse(
    (
      <div style={{ position: "relative", width: "100%", height: "100%", display: "flex", flexDirection: "column", background: "#0E1013", padding: "72px 80px", fontFamily: "Figtree" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 16, color: INK, fontSize: 36 }}>
          <PreviewMark size={44} ink={INK} accent={ACCENT} />
          <span style={{ fontWeight: 600, letterSpacing: "-0.03em" }}>Lodestar</span>
        </div>
        <div style={{ display: "flex", flexDirection: "column", marginTop: 72, fontWeight: 600, fontSize: 88, lineHeight: 1.04, letterSpacing: "-0.035em" }}>
          <span style={{ color: INK }}>Lower fares.</span>
          <span style={{ color: MUTE }}>Sellers you can trust.</span>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 20, marginTop: "auto", fontSize: 28, color: MUTE }}>
          Live Google Flights fares, travel hacks, and an AI that plans the trip
        </div>
        <PreviewArc ink={INK} accent={ACCENT} ground="#0E1013" />
      </div>
    ),
    {
      ...size,
      fonts: [
        { name: "Figtree", data: semibold, style: "normal", weight: 600 },
        { name: "Figtree", data: regular, style: "normal", weight: 400 },
      ],
    },
  );
}
