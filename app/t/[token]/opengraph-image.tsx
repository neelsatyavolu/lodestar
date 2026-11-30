import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { connection } from "next/server";
import { sharedTrip, tripDates } from "./trip";

// A shared trip's link preview: the trip's name, where and when, in the same
// look as the site-wide preview (app/opengraph-image.tsx). Looked up on every
// request so a link whose sharing was turned off stops naming the trip.

export const alt = "A trip shared from Lodestar";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const INK = "#f2f0ea";
const MUTE = "rgba(242,240,234,0.55)";
const ACCENT = "#4C8DFF";

export default async function Image({ params }: { params: Promise<{ token: string }> }) {
  await connection();
  const [trip, serif, sans] = await Promise.all([
    params.then((p) => sharedTrip(p.token)),
    readFile(join(process.cwd(), "assets/fonts/Newsreader-Regular.woff")),
    readFile(join(process.cwd(), "assets/fonts/Geist-Regular.ttf")),
  ]);
  const title = trip?.title ?? "A shared trip";
  const where = trip?.destination ?? null;
  const when = trip ? tripDates(trip) : null;
  const travelers = trip?.travelers && trip.travelers > 1 ? `${trip.travelers} travelers` : null;
  const titleSize = title.length > 40 ? 72 : 96;

  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", background: "#0E0E0D", padding: "72px 80px", fontFamily: "Geist" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 16, color: INK, fontSize: 36 }}>
          <svg width="40" height="40" viewBox="0 0 22 22">
            <path d="M11 1.5 L12.6 9.4 L20.5 11 L12.6 12.6 L11 20.5 L9.4 12.6 L1.5 11 L9.4 9.4 Z" fill={INK} />
          </svg>
          Lodestar
        </div>
        <div style={{ display: "flex", flexDirection: "column", marginTop: 64, fontFamily: "Newsreader", fontSize: titleSize, lineHeight: 1.04, letterSpacing: "-0.015em" }}>
          <span style={{ color: INK, display: "block", lineClamp: 2 }}>{title}</span>
          {where && !title.toLowerCase().includes(where.toLowerCase()) ?<span style={{ color: MUTE }}>{where}</span> : null}
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 20, marginTop: "auto", fontSize: 30, color: MUTE }}>
          <span style={{ width: 48, height: 2, background: ACCENT }} />
          {[when, travelers].filter(Boolean).join("  ·  ") || "Planned on Lodestar"}
        </div>
      </div>
    ),
    {
      ...size,
      fonts: [
        { name: "Newsreader", data: serif, style: "normal", weight: 400 },
        { name: "Geist", data: sans, style: "normal", weight: 400 },
      ],
    },
  );
}
