import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { ShareCover } from "@/components/share/share-map";
import { SharedTripView } from "@/components/share/shared-trip";
import { sharedTrip, tripSummary } from "./trip";

// A trip's read-only share link. Looked up on every request, never cached, so
// turning sharing off closes the link at once. No referrer leaves the page, so
// the link's secret never reaches the sites it links to.

const BASE: Metadata = { robots: { index: false, follow: false }, referrer: "no-referrer" };

// The link preview (iMessage, Slack) names the trip, not Lodestar in general.
export async function generateMetadata({ params }: PageProps<"/t/[token]">): Promise<Metadata> {
  const trip = await sharedTrip((await params).token);
  if (!trip) return { ...BASE, title: "Shared trip — Lodestar" };
  const title = `${trip.title} — Lodestar`;
  const description = tripSummary(trip) || "A trip planned on Lodestar";
  return {
    ...BASE,
    title,
    description,
    openGraph: { title: trip.title, description, siteName: "Lodestar", type: "website" },
    twitter: { card: "summary_large_image", title: trip.title, description },
  };
}

async function Shared({ params }: { params: Promise<{ token: string }> }) {
  await connection();
  const trip = await sharedTrip((await params).token);
  if (!trip) notFound();
  return <SharedTripView trip={trip} today={new Date().toISOString().slice(0, 10)} art={<ShareCover items={trip.items} />} />;
}

export default function SharedTripPage({ params }: PageProps<"/t/[token]">) {
  return (
    <Suspense fallback={<main className="flex-1" />}>
      <Shared params={params} />
    </Suspense>
  );
}
