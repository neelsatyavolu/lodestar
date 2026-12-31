import type { Metadata } from "next";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { Check, Minus } from "lucide-react";
import { Suspense } from "react";
import { PageFrame } from "@/components/page-frame";
import { Button } from "@/components/ui";
import { getDb, type Db } from "@/lib/db/client";
import { getUser } from "@/lib/db/users";
import { checkAuthorize, PARAM_KEYS, single, type AuthorizeParams } from "@/lib/oauth/authorize";
import { agentOrigin } from "@/lib/oauth/metadata";
import { currentUserId } from "@/lib/server/auth";
import { env } from "@/lib/server/env";

// The consent screen an agent sends the traveller to when it connects to
// Skywake Trips over MCP. Signed out: a link to sign in that comes back here.

export const metadata: Metadata = { title: "Connect an app — Skywake", robots: { index: false } };

type Search = Promise<Record<string, string | string[] | undefined>>;

const list = (v: string | string[] | undefined) => (v === undefined ? undefined : Array.isArray(v) ? v : [v]);

/** The request as of now: checked once per visit, outside rendering. */
async function check(db: Db, params: AuthorizeParams & { repeated: boolean }) {
  return checkAuthorize(db, params, agentOrigin(env().APP_URL, (await headers()).get("host")), Date.now());
}

async function Consent({ searchParams }: { searchParams: Search }) {
  const raw = await searchParams;
  const params = single((k) => list(raw[k]), PARAM_KEYS);
  const db = await getDb();
  const checked = await check(db, params);
  if (checked.kind === "redirect") redirect(checked.url);
  if (checked.kind === "show")
    return (
      <PageFrame title="This app can't connect">
        <p className="mt-4 text-[15px] leading-relaxed text-body">{checked.message}</p>
      </PageFrame>
    );

  const { client, redirectUri } = checked.request;
  const userId = await currentUserId();
  const user = userId ? await getUser(db, userId) : null;
  const here = `/oauth/authorize?${new URLSearchParams(Object.entries(params).filter((e): e is [string, string] => typeof e[1] === "string")).toString()}`;
  const returnsTo = new URL(redirectUri);
  const returnsLabel = returnsTo.protocol === "https:" || returnsTo.protocol === "http:" ? returnsTo.host : `${returnsTo.protocol}//`;

  if (!user)
    return (
      <PageFrame title={`Connect ${client.name}`}>
        <p className="mt-4 text-[15px] leading-relaxed text-body">Sign in to Skywake to let {client.name} work on your trips.</p>
        <a href={`/?signin=1&next=${encodeURIComponent(here)}`} className="press mt-7 inline-flex h-11 w-full items-center justify-center rounded-md bg-primary px-5 text-[15px] font-medium text-primary-on hover:bg-primary-hover">
          Sign in to Skywake
        </a>
      </PageFrame>
    );

  return (
    <PageFrame title={`Connect ${client.name}`}>
      <p className="mt-4 text-[15px] leading-relaxed text-body">
        <span className="text-ink">{client.name}</span> wants to plan with your Skywake trips.
      </p>
      <ul className="mt-6 space-y-3.5 text-[14px] leading-relaxed text-body">
        <li className="flex gap-3">
          <Check size={17} className="mt-0.5 shrink-0 text-ok" aria-hidden /> See your trips: itineraries, bookings and confirmation numbers, checklists, notes and budgets.
        </li>
        <li className="flex gap-3">
          <Check size={17} className="mt-0.5 shrink-0 text-ok" aria-hidden /> Add, change and delete things in them, and start new trips.
        </li>
        <li className="flex gap-3">
          <Minus size={17} className="mt-0.5 shrink-0 text-mute" aria-hidden /> It can&apos;t see your password, your email or your AI connections.
        </li>
      </ul>
      <p className="mt-6 text-[13px] leading-relaxed text-mute">
        Signed in as {user.email}. You&apos;ll go back to <span className="text-ink">{returnsLabel}</span>. Disconnect it any time under Agents.
      </p>
      <form method="post" action="/api/oauth/authorize" className="mt-7 flex gap-2">
        {Object.entries(params).map(([k, v]) => (typeof v === "string" ? <input key={k} type="hidden" name={k} value={v} /> : null))}
        <Button type="submit" name="decision" value="allow" size="lg" variant="primary" className="flex-1">
          Allow
        </Button>
        <Button type="submit" name="decision" value="deny" size="lg" variant="quiet">
          Cancel
        </Button>
      </form>
    </PageFrame>
  );
}

export default function AuthorizePage({ searchParams }: { searchParams: Search }) {
  return (
    <Suspense fallback={<main className="flex-1" />}>
      <Consent searchParams={searchParams} />
    </Suspense>
  );
}
