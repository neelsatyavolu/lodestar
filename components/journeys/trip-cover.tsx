import { ArrowLeft, Share2 } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { api } from "@/lib/client";
import type { JourneyWithItems } from "@/lib/journeys/types";
import type { Suggestion } from "@/lib/places/types";
import { Button } from "../ui";
import { MoreMenu } from "./collapsible";
import { fetchPlace, photoUrl } from "./place-cache";
import { countdown, dateRange, travellers, TRIP_TYPE_LABEL } from "./shared";
import { TripChart } from "./trip-chart";

// The trip's header: a wide photo of the destination over its title. The photo
// comes from Google Places; without a Places key (or a match) the trip's own
// chart is the cover, never a broken image.

const COVER_KEY = (d: string) => `lodestar:cover:${d.toLowerCase()}`;

type Cover = { for: string; name: string | null };

function savedCover(destination: string | null): Cover | null {
  if (!destination) return null;
  try {
    const name = sessionStorage.getItem(COVER_KEY(destination));
    return name === null ? null : { for: destination, name: name || null };
  } catch {
    return null;
  }
}

/** The destination's photo from Google Places, looked up once a session when `enabled`: null without one, undefined until that is known. */
export function useCover(destination: string | null, enabled = true): string | null | undefined {
  const [photo, setPhoto] = useState<Cover | null>(() => savedCover(destination));
  const known = photo?.for === destination;
  useEffect(() => {
    if (known || !enabled || !destination || destination.length < 2) return;
    let alive = true;
    const done = (name: string | null) => {
      try {
        sessionStorage.setItem(COVER_KEY(destination), name ?? "");
      } catch {
        /* storage off: look it up next visit */
      }
      if (alive) setPhoto({ for: destination, name });
    };
    const saved = savedCover(destination);
    if (saved) {
      Promise.resolve().then(() => alive && setPhoto(saved));
    } else {
      api<{ suggestions: Suggestion[]; provider: string }>(`/api/places/search?q=${encodeURIComponent(destination)}`)
        .then(async (r) => {
          const first = r.suggestions.find((s) => s.id.startsWith("g:"));
          if (!first) return done(null);
          const { place } = await fetchPlace(first.id);
          done(place?.photos[0] ?? null);
        })
        .catch(() => done(null));
    }
    return () => {
      alive = false;
    };
  }, [destination, enabled, known]);
  if (!destination || destination.length < 2) return null;
  return known ? photo.name : undefined;
}

/** Photos already shown this visit: they come straight back, without fading in again. */
const shownPhotos = new Set<string>();

/** A trip's picture: the destination's photo, or the chart of its stops when there is none. Blank until that is known, so one never flashes before the other. */
export function CoverArt({ journey, photo, width }: { journey: JourneyWithItems; photo: string | null | undefined; width: number }) {
  const src = photo ? photoUrl(photo, width) : null;
  const [seenBefore] = useState(() => src !== null && shownPhotos.has(src));
  const [loaded, setLoaded] = useState<string | null>(seenBefore ? src : null);
  const [failed, setFailed] = useState<string | null>(null);
  if (photo === undefined) return null;
  if (!src || failed === src) return <TripChart items={journey.items} className="absolute inset-0 size-full" />;
  return (
    // eslint-disable-next-line @next/next/no-img-element -- a redirect to Google's image host; next/image can't proxy it.
    <img
      src={src}
      alt=""
      loading={seenBefore ? "eager" : "lazy"}
      decoding={seenBefore ? "sync" : "async"}
      onLoad={() => {
        shownPhotos.add(src);
        setLoaded(src);
      }}
      onError={() => setFailed(src)}
      className={`absolute inset-0 size-full object-cover transition-opacity duration-300 ${loaded === src ? "opacity-100" : "opacity-0"}`}
    />
  );
}

/** Share and Delete are the owner's: leave them out for a trip someone shared with you. */
type Props = { journey: JourneyWithItems; onBack: () => void; onEdit: () => void; onShare?: () => void; onDelete?: () => void; extra?: ReactNode };

export function TripCover({ journey, onBack, onEdit, onShare, onDelete, extra }: Props) {
  const photo = useCover(journey.destination);
  const when = countdown(journey);
  const facts = [dateRange(journey.startDate, journey.endDate), journey.travelers ? travellers(journey.travelers) : null, journey.tripType ? TRIP_TYPE_LABEL[journey.tripType] : null].filter(Boolean).join(" · ");
  return (
    <header>
      <div className="-ml-3 -mr-2 mb-2 flex items-center justify-between">
        <Button size="sm" variant="quiet" onClick={onBack}>
          <ArrowLeft size={15} /> All trips
        </Button>
        <div className="flex items-center gap-1">
          {onShare && (
            <Button size="sm" variant="ghost" onClick={onShare}>
              <Share2 size={14} /> {journey.shareToken ? "Shared" : "Share"}
            </Button>
          )}
          <MoreMenu label="Trip actions" items={[{ label: "Edit trip", onSelect: onEdit }, ...(onDelete ? [{ label: "Delete trip", onSelect: onDelete, danger: true }] : [])]} />
        </div>
      </div>
      <div className="relative h-[150px] overflow-hidden rounded-2xl bg-tint sm:h-[220px]">
        <CoverArt journey={journey} photo={photo} width={1600} />
      </div>
      <h1 className="font-display mt-6 text-[clamp(32px,4.6vw,46px)] text-ink [text-wrap:balance]">{journey.title}</h1>
      <p className="mt-2 text-[15px] text-body tnum">
        {facts}
        {when && <span className="whitespace-nowrap font-medium text-accent"> · {when}</span>}
      </p>
      {extra && <div className="mt-2">{extra}</div>}
    </header>
  );
}
