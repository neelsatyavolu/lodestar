import { Plus, Trash2, Wallet } from "lucide-react";
import { useState } from "react";
import { api, post } from "@/lib/client";
import { budget, CATEGORY_OF } from "@/lib/journeys/plan";
import { COST_CATEGORIES, type Cost, type CostCategory, type TripDetail } from "@/lib/journeys/types";
import { inputClass } from "../dialog";
import { Tick, useShuffle } from "../motion";
import { Button, IconButton, Select } from "../ui";
import { Tick as Checkbox } from "./tick";
import { AiButton, AiStatus, EmptyState, TabHead, type Generator } from "./ai-draft";
import { amount, errorText } from "./shared";

// What the trip costs: paid (bookings and costs marked paid) and estimated
// (plans not booked yet and expected extras), by category and per person.

const CATEGORY_LABEL: Record<CostCategory, string> = { flights: "Flights", stays: "Stays", transport: "Getting around", dining: "Food and drink", activities: "Activities", other: "Other" };

function AddCost({ journeyId, currency, onAdded }: { journeyId: string; currency: string; onAdded: (c: Cost) => void }) {
  const [label, setLabel] = useState("");
  const [value, setValue] = useState("");
  const [category, setCategory] = useState<CostCategory>("other");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const add = async () => {
    const n = Number(value);
    if (!label.trim() || !Number.isFinite(n) || n < 0) return setError("Give it a name and an amount.");
    setBusy(true);
    setError(null);
    try {
      const { cost } = await post<{ cost: Cost }>(`/api/journeys/${journeyId}/costs`, { label: label.trim(), amount: n, currency, category, paid: false });
      onAdded(cost);
      setLabel("");
      setValue("");
    } catch (err) {
      setError(errorText(err, "Couldn't add it."));
    } finally {
      setBusy(false);
    }
  };
  return (
    <form
      className="space-y-2"
      onSubmit={(e) => {
        e.preventDefault();
        add();
      }}
    >
      <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_150px_120px_auto]">
        <input value={label} onChange={(e) => setLabel(e.target.value)} placeholder="Gas, tips, resort fee" aria-label="What it's for" maxLength={120} className={inputClass} />
        <Select label="Category" value={category} onChange={setCategory} options={COST_CATEGORIES.map((c): [CostCategory, string] => [c, CATEGORY_LABEL[c]])} />
        <input value={value} onChange={(e) => setValue(e.target.value)} inputMode="decimal" placeholder={`Amount (${currency})`} aria-label="Amount" className={`${inputClass} tnum`} />
        <Button type="submit" disabled={busy} className="max-sm:!h-12 sm:!h-auto">
          <Plus size={14} /> Add
        </Button>
      </div>
      {error && <p className="text-[13px] text-danger">{error}</p>}
    </form>
  );
}

export function BudgetTab({ trip, gen, onOpenItem, onCosts }: { trip: TripDetail; gen: Generator; onOpenItem: (id: string) => void; onCosts: (update: (c: Cost[]) => Cost[]) => void }) {
  const [error, setError] = useState<string | null>(null);
  const b = budget(trip);
  const most = Math.max(1, ...b.lines.map((l) => l.paid + l.estimated));
  const priced = trip.items.filter((i) => i.status !== "cancelled" && i.status !== "suggested" && (i.details.price !== undefined || i.details.estimate !== undefined));

  const patch = async (c: Cost, body: Partial<Cost>) => {
    onCosts((cs) => cs.map((x) => (x.id === c.id ? { ...x, ...body } : x)));
    try {
      const { cost } = await api<{ cost: Cost }>(`/api/journeys/costs/${c.id}`, { method: "PATCH", body: JSON.stringify(body) });
      onCosts((cs) => cs.map((x) => (x.id === c.id ? cost : x)));
    } catch (err) {
      onCosts((cs) => cs.map((x) => (x.id === c.id ? c : x)));
      setError(errorText(err, "Couldn't update it."));
    }
  };
  const costs = useShuffle<HTMLUListElement>(trip.costs.map((c) => c.id).join());
  const remove = async (c: Cost) => {
    try {
      await api(`/api/journeys/costs/${c.id}`, { method: "DELETE" });
      onCosts((cs) => cs.filter((x) => x.id !== c.id));
    } catch (err) {
      setError(errorText(err, "Couldn't remove it."));
    }
  };

  return (
    <div className="space-y-8">
      <TabHead title="Budget" sub={b.otherCurrencies.length ? `Amounts in ${b.otherCurrencies.join(", ")} aren't counted.` : undefined}>
        {b.total > 0 && <AiButton gen={gen} part="budget" label="Re-estimate" />}
      </TabHead>
      <AiStatus gen={gen} parts={["budget"]} />
      {error && <p className="text-[13px] text-danger">{error}</p>}

      {b.total === 0 ? (
        <EmptyState icon={<Wallet size={18} />} title="No costs yet" body="Prices from your bookings add up here on their own. Your AI can estimate the rest: meals, activities, gas, fees.">
          <AiButton gen={gen} part="budget" variant="primary" />
        </EmptyState>
      ) : (
        <div className="rounded-2xl bg-card p-5 sm:p-6">
          <p className="text-[40px] font-semibold leading-none tracking-[-0.035em] text-ink">
            <Tick value={b.total}>{amount(b.total, b.currency)}</Tick>
          </p>
          <p className="mt-2 text-[14px] text-mute tnum">
            {amount(b.paid, b.currency)} paid, about {amount(b.estimated, b.currency)} to come.{" "}
            {b.perPerson ? `Around ${amount(b.perPerson, b.currency)} each for ${trip.travelers} travellers.` : "Set how many are going in Edit trip to see it per person."}
          </p>
          <ul className="mt-6 space-y-4">
            {b.lines.map((l) => {
              const total = l.paid + l.estimated;
              return (
                <li key={l.category}>
                  <div className="flex items-baseline justify-between gap-4 text-[15px]">
                    <span className="text-ink">{CATEGORY_LABEL[l.category]}</span>
                    <span className="text-right tnum">
                      <span className="mr-2.5 text-[13px] text-mute">{l.paid && l.estimated ? `${amount(l.paid, b.currency)} paid` : l.paid ? "Paid" : "Estimate"}</span>
                      <span className="font-medium text-ink">{amount(total, b.currency)}</span>
                    </span>
                  </div>
                  <div className="mt-2 h-1.5" aria-hidden>
                    <div className="flex h-full gap-0.5 transition-[width] duration-(--spring-ms) ease-spring" style={{ width: `${Math.max(1.5, (total / most) * 100)}%` }}>
                      {l.paid > 0 && <span className="h-full rounded-full bg-ink" style={{ flex: l.paid }} />}
                      {l.estimated > 0 && <span className="h-full rounded-full bg-stone" style={{ flex: l.estimated }} />}
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      <section aria-labelledby="extras-head" className="space-y-3">
        <div>
          <h3 id="extras-head" className="text-[17px] font-semibold tracking-[-0.015em] text-ink">
            Other costs
          </h3>
          <p className="mt-0.5 text-[14px] text-mute">Things that aren&apos;t a booking. Tick paid once they are.</p>
        </div>
        {trip.costs.length > 0 && (
          <ul ref={costs} className="divide-y divide-hairline rounded-xl bg-card">
            {trip.costs.map((c) => (
              <li key={c.id} data-key={c.id} className="group flex items-center gap-3 px-5 py-3">
                <label className="inline-grid shrink-0 cursor-pointer place-items-center pointer-coarse:-mx-2.5 pointer-coarse:size-11">
                  <Checkbox checked={c.paid} onChange={() => patch(c, { paid: !c.paid })} label={`${c.label} paid`} />
                </label>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[15px] text-ink">{c.label}</span>
                  <span className="block text-[13px] text-mute">
                    {CATEGORY_LABEL[c.category]}
                    {c.source === "ai" ? " · AI estimate" : c.source === "agent" ? " · added by an agent" : ""}
                  </span>
                </span>
                <span className={`tnum shrink-0 text-[15px] ${c.paid ? "text-body" : "text-mute"}`}>{c.paid ? "" : "~"}{amount(c.amount, c.currency)}</span>
                <IconButton label={`Remove ${c.label}`} onClick={() => remove(c)} className="-mr-2 hover:text-danger">
                  <Trash2 size={15} />
                </IconButton>
              </li>
            ))}
          </ul>
        )}
        <AddCost journeyId={trip.id} currency={b.currency} onAdded={(c) => onCosts((cs) => [...cs, c])} />
      </section>

      {priced.length > 0 && (
        <section aria-labelledby="from-plan-head" className="space-y-3">
          <h3 id="from-plan-head" className="text-[17px] font-semibold tracking-[-0.015em] text-ink">
            From your plan
          </h3>
          <ul className="divide-y divide-hairline rounded-xl bg-card">
            {priced.map((i) => {
              const paid = i.status === "booked" && i.details.price !== undefined;
              const value = paid ? i.details.price! : (i.details.estimate ?? i.details.price!);
              return (
                <li key={i.id}>
                  <button type="button" onClick={() => onOpenItem(i.id)} className="flex w-full cursor-pointer items-center gap-3 px-5 py-3 text-left hover:bg-hover">
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[15px] text-ink">{i.title}</span>
                      <span className="block text-[13px] text-mute">
                        {CATEGORY_LABEL[CATEGORY_OF[i.kind]]} · {paid ? "paid" : "estimate"}
                      </span>
                    </span>
                    <span className={`tnum shrink-0 text-[15px] ${paid ? "text-body" : "text-mute"}`}>
                      {paid ? "" : "~"}
                      {amount(value, i.details.currency)}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </div>
  );
}
