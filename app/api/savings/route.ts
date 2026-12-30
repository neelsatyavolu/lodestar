import { z } from "zod";
import { fromError, ok, rateLimited, readJson } from "@/lib/api";
import { findSavings } from "@/lib/search";
import { SearchQuerySchema } from "@/lib/types";

// Google can be slow; leave room beyond the fares client timeout.
export const maxDuration = 60;

const Price = z.number().positive().max(1_000_000).nullable();
const Known = z.object({ cheapest: Price, baseline: Price });

// POST /api/savings {...search, known}: more ways to pay less than the search found. Runs only when someone asks.
export async function POST(req: Request) {
  const limited = rateLimited(req, "savings", 10);
  if (limited) return limited;
  try {
    const body = (await readJson(req)) as Record<string, unknown> | null;
    const query = SearchQuerySchema.parse(body);
    return ok(await findSavings(query, Known.parse(body?.known), req.signal));
  } catch (err) {
    return fromError(err, "savings check");
  }
}
