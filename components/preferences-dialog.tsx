import { useState } from "react";
import { ALLIANCES, ALLIANCE_LABEL, displayName, type Preferences } from "@/lib/preferences";
import type { Cabin, MaxStops } from "@/lib/types";
import { AirportField } from "./airport-field";
import { Dialog, Field, Group, inputClass } from "./dialog";
import { DiningFields, DoingFields } from "./tastes";
import { Button, Chip, Select, Toggle } from "./ui";
import { XanomAccountRow } from "./xanom";

export const CABIN_LABEL: Record<Cabin, string> = { ECONOMY: "Economy", PREMIUM_ECONOMY: "Premium economy", BUSINESS: "Business", FIRST: "First" };
export const STOP_LABEL: Record<MaxStops, string> = { ANY: "Any", "0": "Nonstop only", "1": "1 stop or fewer", "2": "2 stops or fewer" };

export const CABIN_OPTIONS = Object.entries(CABIN_LABEL) as [Cabin, string][];
export const STOP_OPTIONS = (["ANY", "0", "1", "2"] as const).map((v): [MaxStops, string] => [v, STOP_LABEL[v]]);
export const ADULT_OPTIONS = [1, 2, 3, 4, 5, 6].map((n): [number, string] => [n, `${n} adult${n > 1 ? "s" : ""}`]);
export const BAG_OPTIONS: [number, string][] = [
  [0, "None"],
  [1, "1 checked bag"],
  [2, "2 checked bags"],
];

/** Alliance chips: any number on, none means every airline. */
export function AllianceChips({ value, onChange }: { value: Preferences["alliances"]; onChange: (v: Preferences["alliances"]) => void }) {
  return (
    <div className="flex flex-wrap gap-2">
      {ALLIANCES.map((a) => {
        const on = value.includes(a);
        return (
          <Chip key={a} on={on} aria-pressed={on} onClick={() => onChange(on ? value.filter((x) => x !== a) : [...value, a])}>
            {ALLIANCE_LABEL[a]}
          </Chip>
        );
      })}
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-4">
      <h3 className="text-[16px] font-semibold tracking-[-0.01em] text-ink">{title}</h3>
      {children}
    </section>
  );
}

export function PreferencesDialog({
  open,
  onClose,
  value,
  signedIn,
  email,
  xanomEmail,
  onSave,
  onCreateAccount,
  onSignOut,
  aiName,
  onDisconnectAi,
}: {
  open: boolean;
  onClose: () => void;
  value: Preferences;
  signedIn: boolean;
  email: string | null;
  /** The linked Xanom account's email, or null when not linked. */
  xanomEmail: string | null;
  /** Applies the preferences now; saves them when signed in. Resolves with an error message or null. */
  onSave: (prefs: Preferences) => Promise<string | null>;
  onCreateAccount: (prefs: Preferences) => void;
  onSignOut: () => void;
  /** The connected AI's name ("ChatGPT"), or null. */
  aiName: string | null;
  onDisconnectAi: () => void;
}) {
  const [p, setP] = useState<Preferences>(value);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const set = <K extends keyof Preferences>(k: K, v: Preferences[K]) => setP((cur) => ({ ...cur, [k]: v }));

  const save = async () => {
    setBusy(true);
    setError(null);
    const problem = await onSave(p);
    setBusy(false);
    if (problem) setError(problem);
    else onClose();
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Travel preferences"
      width={600}
      footer={
        <div className="space-y-2">
          {error && <p className="text-[13px] text-danger">{error}</p>}
          <div className="flex flex-wrap items-center justify-end gap-2">
            {!signedIn && <span className="mr-auto text-[13px] text-mute">These apply now. Create an account to keep them.</span>}
            {signedIn && email && <span className="mr-auto truncate text-[13px] text-mute">Signed in as {email}</span>}
            {aiName && (
              <Button variant="quiet" onClick={onDisconnectAi}>
                Disconnect {aiName}
              </Button>
            )}
            {signedIn && (
              <Button
                variant="quiet"
                onClick={() => {
                  onSignOut();
                  onClose();
                }}
              >
                Sign out
              </Button>
            )}
            {!signedIn && (
              <Button
                variant="ghost"
                onClick={() => {
                  onCreateAccount(p);
                  onClose();
                }}
              >
                Create account
              </Button>
            )}
            <Button variant="primary" disabled={busy} onClick={save}>
              {busy ? "Saving…" : signedIn ? "Save preferences" : "Use for now"}
            </Button>
          </div>
        </div>
      }
    >
      <div className="space-y-9 px-6 pb-6 pt-3">
        {signedIn && (
          <Section title="You">
            <Field label="Your name">
              <input
                id="display-name"
                value={p.displayName}
                onChange={(e) => set("displayName", e.target.value)}
                maxLength={60}
                autoComplete="name"
                placeholder={email ? displayName("", email) : "Your name"}
                className={inputClass}
              />
            </Field>
          </Section>
        )}
        {signedIn && (
          <Section title="Xanom account">
            <XanomAccountRow xanomEmail={xanomEmail} />
          </Section>
        )}
        <Section title="Where you fly from">
          <AirportField bare label="Home airports, filled in for new searches" value={p.homeAirports} onChange={(v) => set("homeAirports", v)} placeholder="City or airport" />
        </Section>

        <Section title="Airlines">
          <Group label="Only show these alliances">
            <AllianceChips value={p.alliances} onChange={(v) => set("alliances", v)} />
            <p className="mt-2 text-[13px] text-mute">Leave all off to see every airline. Google also includes close partners of an alliance.</p>
          </Group>
          <AirportField bare kind="airline" max={10} label="Rank these airlines higher, say where you have status" value={p.preferredAirlines} onChange={(v) => set("preferredAirlines", v)} placeholder="Airline name or code" />
          <AirportField bare kind="airline" max={20} label="Never show these airlines" value={p.avoidedAirlines} onChange={(v) => set("avoidedAirlines", v)} placeholder="Airline name or code" />
        </Section>

        <Section title="Trip defaults">
          <div className="grid gap-3 sm:grid-cols-2">
            <Group label="Cabin">
              <Select label="Cabin" value={p.cabin} onChange={(v) => set("cabin", v)} options={CABIN_OPTIONS} />
            </Group>
            <Group label="Stops">
              <Select label="Stops" value={p.stops} onChange={(v) => set("stops", v)} options={STOP_OPTIONS} />
            </Group>
            <Group label="Travellers">
              <Select label="Travellers" value={p.adults} onChange={(v) => set("adults", v)} options={ADULT_OPTIONS} />
            </Group>
            <Group label="Checked bags">
              <Select label="Checked bags" value={p.bags} onChange={(v) => set("bags", v)} options={BAG_OPTIONS} />
            </Group>
          </div>
        </Section>

        <Section title="Comfort and sellers">
          <div className="grid gap-x-6 gap-y-1 sm:grid-cols-2">
            <Toggle checked={p.avoidRedEyes} onChange={(v) => set("avoidRedEyes", v)} label="Avoid red-eyes" />
            <Toggle checked={p.avoidSelfTransfer} onChange={(v) => set("avoidSelfTransfer", v)} label="Avoid self-transfers" />
            <Toggle checked={p.noBasicEconomy} onChange={(v) => set("noBasicEconomy", v)} label="No basic economy" />
            <Toggle checked={p.trustedOnly} onChange={(v) => set("trustedOnly", v)} label="Trusted sellers only" />
          </div>
        </Section>

        <Section title="Hacks to run on every search">
          <div className="grid gap-x-6 gap-y-1 sm:grid-cols-2">
            <Toggle checked={p.nearby} onChange={(v) => set("nearby", v)} label="Nearby airports" />
            <Toggle checked={p.flexible} onChange={(v) => set("flexible", v)} label="±3 days" />
            <Toggle checked={p.split} onChange={(v) => set("split", v)} label="Two one-ways" />
          </div>
        </Section>

        <Section title="Food, for Trips' dining plans">
          <DiningFields p={p} set={set} />
        </Section>

        <Section title="Things to do and hotels">
          <DoingFields p={p} set={set} />
        </Section>
      </div>
    </Dialog>
  );
}
