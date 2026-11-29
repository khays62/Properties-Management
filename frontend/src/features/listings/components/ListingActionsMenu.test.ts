import { describe, expect, it } from "vitest";

import { getListingAvailableActions } from "../utils/transitions";

describe("listing action availability", () => {
  const listing = (
    status: "DRAFT" | "PUBLISHED" | "PAUSED" | "CLOSED" | "EXPIRED",
    unit_status: "AVAILABLE" | "LISTED" | "OCCUPIED",
  ) => ({ status, unit_status });

  it("allows publishing drafts and republishing paused listings", () => {
    expect(getListingAvailableActions(listing("DRAFT", "AVAILABLE"))).toEqual([
      "publish",
    ]);
    expect(getListingAvailableActions(listing("PAUSED", "LISTED"))).toEqual([
      "publish",
    ]);
  });

  it("allows pausing and closing published listings only", () => {
    expect(getListingAvailableActions(listing("PUBLISHED", "LISTED"))).toEqual([
      "pause",
      "close",
    ]);
  });

  it("offers relisting for closed or expired listings when their unit is available", () => {
    expect(getListingAvailableActions(listing("CLOSED", "AVAILABLE"))).toEqual([
      "relist",
    ]);
    expect(getListingAvailableActions(listing("EXPIRED", "AVAILABLE"))).toEqual([
      "relist",
    ]);
    expect(getListingAvailableActions(listing("CLOSED", "OCCUPIED"))).toEqual(
      [],
    );
    expect(getListingAvailableActions(listing("EXPIRED", "LISTED"))).toEqual(
      [],
    );
  });
});
