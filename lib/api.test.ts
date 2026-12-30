import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { fail, fromError } from "./api";
import { FaresError } from "./fares";

// Cloudflare swaps the body of a 502 or 504 for its own page, so people would never see our message.
describe("fail", () => {
  it.each([502, 504])("sends %i as 503 so the message survives Cloudflare", async (status) => {
    const res = fail("Try again in a moment.", status);
    expect(res.status).toBe(503);
    expect(await res.json()).toEqual({ ok: false, error: "Try again in a moment." });
  });

  it.each([400, 429, 500, 503])("keeps %i", (status) => {
    expect(fail("No.", status).status).toBe(status);
  });

  it("covers fare service failures", () => {
    expect(fromError(new FaresError("Google did not answer.", 502), "search").status).toBe(503);
  });
});
