import { ArrowUpRight, ChevronDown, Star } from "lucide-react";
import { useState } from "react";
import { day, money } from "@/lib/format";
import type { FlexSaving } from "@/lib/stays/flex";
import { refundable, STAY_TIER_LABEL, type VerifiedOffer } from "@/lib/stays/offers";
import type { Hotel } from "@/lib/stays/types";
import { Logo } from "./logo";
import { Reveal } from "./motion";
import { bookClass } from "./sellers-panel";
import { Button, StatusDot } from "./ui";

// One hotel from a Stays search: Google's "from" price, a cheaper-dates hint,
// and on opening, every seller's price with taxes and which of them we trust.

export type OfferCheck = { state: "loading" } | { state: "done"; offers: VerifiedOffer[]; url: string } | { state: "error"; error: string };

const TIER_DOT = { airline: "ok", trusted: "ok", unvetted: "warn" } as const;

function OfferRow({ offer, nights }: { offer: VerifiedOffer; nights: number }) {
  return (
    <div className="flex items-center gap-3 border-t border-hairline py-3 first:border-t-0">
      <Logo src={offer.logo} name={offer.seller} size={32} />
      <div className="min-w-0 flex-1">
        <div className="truncate text-[14px] font-medium text-ink">{offer.seller}</div>
        <div className="flex flex-wrap items-center gap-x-3 text-[13px]">
          <span className="inline-flex items-center gap-1.5 text-mute">
            <StatusDot state={TIER_DOT[offer.tier]} className="!size-1.5" /> {STAY_TIER_LABEL[offer.tier]}
          </span>
          {offer.free_cancel_until && <span className="text-body">Free cancellation until {day(offer.free_cancel_until)}</span>}
        </div>
      </div>
      <div className="text-right tnum">
        <div className="text-[15px] font-semibold text-ink">{money(offer.total)}</div>
        <div className="text-[12px] text-mute">
          {money(offer.nightly)} × {nights} nights
        </div>
      </div>
      {offer.url && (
        <a
          href={offer.url}
          target="_blank"
          rel="noopener noreferrer"
          title={`Continue to ${offer.seller} through Google Hotels`}
          className={bookClass}
        >
          Book <ArrowUpRight size={13} />
        </a>
      )}
    </div>
  );
}

function RefundableNote({ offers, nights }: { offers: VerifiedOffer[]; nights: number }) {
  const r = refundable(offers, nights);
  if (r.kind === "none") return <p className="text-[13px] text-mute">None of these rates can be cancelled for free.</p>;
  if (r.kind === "included") return <p className="text-[13px] text-body">The cheapest rate here can be cancelled for free until {day(r.offer.free_cancel_until!)}.</p>;
  return (
    <p className="text-[13px] text-body">
      <span className="text-ink">Refundable for {money(r.extra)} more</span> ({money(r.perNight)} a night) with {r.offer.seller}, free to cancel until {day(r.offer.free_cancel_until!)}.
    </p>
  );
}

function OffersPanel({ check, nights, trustedOnly, onRetry }: { check: OfferCheck; nights: number; trustedOnly: boolean; onRetry: () => void }) {
  const [showAll, setShowAll] = useState(!trustedOnly);
  if (check.state === "loading") {
    return (
      <div className="space-y-2">
        {[0, 1, 2].map((i) => (
          <div key={i} className="skeleton h-14 rounded-lg" />
        ))}
        <p className="pt-1 text-[13px] text-mute">Reading every seller&apos;s price for these dates…</p>
      </div>
    );
  }
  if (check.state === "error") {
    return (
      <div className="space-y-2 text-sm text-mute">
        <p>{check.error}</p>
        <Button size="sm" onClick={onRetry}>
          Try again
        </Button>
      </div>
    );
  }
  const hidden = check.offers.filter((o) => o.tier === "unvetted");
  const shown = check.offers.filter((o) => o.tier !== "unvetted");
  const row = (o: VerifiedOffer) => <OfferRow key={`${o.seller}-${o.total}-${o.free_cancel_until}`} offer={o} nights={nights} />;
  const cheapestHidden = hidden[0] && shown[0] ? shown[0].total - hidden[0].total : 0;
  return (
    <div className="space-y-3">
      <RefundableNote offers={showAll ? check.offers : shown} nights={nights} />
      <div>
        {shown.map(row)}
        {!shown.length && <p className="py-3 text-sm text-mute">Only agencies we haven&apos;t vetted list this hotel for these dates.</p>}
        <Reveal open={showAll && hidden.length > 0} className={shown.length ? "border-t border-hairline" : ""}>
          {hidden.map(row)}
        </Reveal>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
        {hidden.length > 0 && (
          <button type="button" onClick={() => setShowAll(!showAll)} className="cursor-pointer text-[13px] text-accent hover:underline">
            {showAll ? "Hide unvetted agencies" : `Show ${hidden.length} unvetted agenc${hidden.length === 1 ? "y" : "ies"}`}
            {!showAll && cheapestHidden > 0 && <span className="text-mute"> (from {money(hidden[0].total)}, {money(cheapestHidden)} less)</span>}
          </button>
        )}
        <a href={check.url} target="_blank" rel="noopener noreferrer" className="ml-auto inline-flex items-center gap-1 text-[13px] text-mute hover:text-ink">
          Open on Google Hotels <ArrowUpRight size={12} />
        </a>
      </div>
    </div>
  );
}

export function StayCard({
  hotel,
  nights,
  check,
  onCheck,
  saving,
  onShift,
  trustedOnly,
}: {
  hotel: Hotel;
  nights: number;
  check?: OfferCheck;
  onCheck: () => void;
  saving?: FlexSaving;
  onShift: (s: FlexSaving) => void;
  trustedOnly: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [imageFailed, setImageFailed] = useState(false);
  const toggle = () => {
    if (!open && !check) onCheck();
    setOpen(!open);
  };
  return (
    <article className="overflow-hidden rounded-xl bg-card">
      <button type="button" onClick={toggle} aria-expanded={open} className="group flex w-full cursor-pointer items-center gap-4 p-3 text-left hover:bg-hover sm:gap-5">
        <span className="h-20 w-24 shrink-0 overflow-hidden rounded-lg bg-elevated sm:h-[104px] sm:w-40">
          {hotel.image && !imageFailed && (
            // Google's thumbnails; next/image would need their host allow-listed for no gain at this size.
            // eslint-disable-next-line @next/next/no-img-element
            <img src={hotel.image} alt="" loading="lazy" referrerPolicy="no-referrer" onError={() => setImageFailed(true)} className="size-full object-cover transition-[scale] duration-500 ease-spring group-hover:scale-[1.04]" />
          )}
        </span>
        <span className="min-w-0 flex-1 space-y-1.5">
          <span className="block text-[16px] font-semibold leading-snug tracking-[-0.01em] text-ink">{hotel.name}</span>
          <span className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-mute">
            {hotel.rating !== null && (
              <span className="inline-flex items-center gap-1 text-ink tnum">
                <Star size={13} className="fill-current" aria-hidden />
                {hotel.rating.toFixed(1)}
                {hotel.reviews !== null && <span className="text-mute">({hotel.reviews.toLocaleString("en-US")})</span>}
              </span>
            )}
            {hotel.stars !== null && <span>{hotel.stars}-star</span>}
            {hotel.deal_pct !== null && <span className="text-ok">{hotel.deal_pct}% under usual</span>}
          </span>
          {hotel.amenities.length > 0 && <span className="block truncate text-[13px] text-mute max-sm:hidden">{hotel.amenities.slice(0, 4).join(", ")}</span>}
        </span>
        <span className="shrink-0 text-right">
          <span className="block text-[22px] font-semibold tracking-[-0.02em] text-ink tnum">{money(hotel.price)}</span>
          <span className="block text-[13px] text-mute">a night</span>
        </span>
        <ChevronDown size={18} className={`mr-2 shrink-0 text-mute transition-transform duration-(--spring-ms) ease-spring group-hover:text-ink max-sm:hidden ${open ? "rotate-180" : ""}`} aria-hidden />
      </button>
      {saving && (
        <button type="button" onClick={() => onShift(saving)} className="block w-full cursor-pointer px-4 pb-3.5 text-left text-[13px] text-accent hover:underline">
          About {money(saving.saving)} less arriving {saving.shift === "earlier" ? "a night earlier" : "a night later"} ({day(saving.checkin)} – {day(saving.checkout)}). Search those dates
        </button>
      )}
      <Reveal open={open}>
        <div className="mx-4 border-t border-hairline py-5">
          <div className="mb-3 text-[14px] font-medium text-ink">Who sells this stay, with taxes and fees</div>
          {check ? <OffersPanel check={check} nights={nights} trustedOnly={trustedOnly} onRetry={onCheck} /> : null}
        </div>
      </Reveal>
    </article>
  );
}
