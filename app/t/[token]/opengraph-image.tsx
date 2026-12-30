import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { PreviewArc, PreviewMark } from "@/components/preview-art";
import { connection } from "next/server";
import { sharedTrip, tripDates } from "./trip";

// A shared trip's link preview: the trip's name, where and when, in the same
// look as the site-wide preview (app/opengraph-image.tsx). Looked up on every
// request so a link whose sharing was turned off stops naming the trip.

export const alt = "A trip shared from Lodestar";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const INK = "#F1F4F7";
const MUTE = "#929BA6";
const ACCENT = "#86A9FF";

export default async function Image({ params }: { params: Promise<{ token: string }> }) {
  await connection();
  const [trip, semibold, regular] = await Promise.all([
    params.then((p) => sharedTrip(p.token)),
    readFile(join(process.cwd(), "assets/fonts/Figtree-SemiBold.ttf")),
    readFile(join(process.cwd(), "assets/fonts/Figtree-Regular.ttf")),
  ]);
  const title = trip?.title ?? "A shared trip";
  const where = trip?.destination ?? null;
  const when = trip ? tripDates(trip) : null;
  const travelers = trip?.travelers && trip.travelers > 1 ? `${trip.travelers} travelers` : null;
  const titleSize = title.length > 40 ? 72 : 96;

  return new ImageResponse(
    (
      <div style={{ position: "relative", width: "100%", height: "100%", display: "flex", flexDirection: "column", background: "#0E1013", padding: "72px 80px", fontFamily: "Figtree" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 16, color: INK, fontSize: 36 }}>
          <PreviewMark size={44} ink={INK} accent={ACCENT} />
          <span style={{ fontWeight: 600, letterSpacing: "-0.03em" }}>Lodestar</span>
        </div>
        <div style={{ display: "flex", flexDirection: "column", marginTop: 64, fontWeight: 600, fontSize: titleSize, lineHeight: 1.04, letterSpacing: "-0.035em" }}>
          <span style={{ color: INK, display: "block", lineClamp: 2 }}>{title}</span>
          {where && !title.toLowerCase().includes(where.toLowerCase()) ?<span style={{ color: MUTE }}>{where}</span> : null}
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 20, marginTop: "auto", fontSize: 30, color: MUTE }}>
          {[when, travelers].filter(Boolean).join("  ·  ") || "Planned on Lodestar"}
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
