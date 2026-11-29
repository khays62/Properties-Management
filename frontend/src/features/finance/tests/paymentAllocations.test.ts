import { describe, expect, it } from "vitest";

import {
  buildPaymentAllocations,
  getSelectedBalanceCents,
} from "../utils/paymentAllocations";

const marchCharge = {
  id: "march-charge",
  balance: "800.00",
  due_date: "2026-03-01",
  billing_month: 3,
  billing_year: 2026,
};

const aprilCharge = {
  id: "april-charge",
  balance: "800.00",
  due_date: "2026-04-01",
  billing_month: 4,
  billing_year: 2026,
};

describe("payment allocations", () => {
  it("allocates across selected charges from oldest due date first", () => {
    expect(
      buildPaymentAllocations(
        [aprilCharge, marchCharge],
        [aprilCharge.id, marchCharge.id],
        "1000.00",
      ),
    ).toEqual([
      { rent_charge: marchCharge.id, amount_allocated: "800.00" },
      { rent_charge: aprilCharge.id, amount_allocated: "200.00" },
    ]);
  });

  it("allows partial payments and rejects amounts above selected balances", () => {
    expect(
      buildPaymentAllocations(
        [marchCharge, aprilCharge],
        [marchCharge.id, aprilCharge.id],
        "500.00",
      ),
    ).toEqual([
      { rent_charge: marchCharge.id, amount_allocated: "500.00" },
    ]);
    expect(
      buildPaymentAllocations(
        [marchCharge],
        [marchCharge.id],
        "800.01",
      ),
    ).toBeNull();
  });

  it("sums selected balances in cents", () => {
    expect(
      getSelectedBalanceCents(
        [marchCharge, aprilCharge],
        [marchCharge.id],
      ),
    ).toBe(80000);
  });
});
