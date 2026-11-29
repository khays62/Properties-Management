import { describe, expect, it } from "vitest";

import { receiptToCsv } from "../utils/receiptExport";
import type { ReceiptDetails } from "../types/finance";

const receipt: ReceiptDetails = {
  id: "c5513a82-c7b3-41bd-bdae-9e7a70c6e8ac",
  payment: "996b7f24-8762-4c08-86e4-6835ed59a5e5",
  payment_reference_number: "CASH-001",
  tenant_name: "Amina Tenant",
  payment_amount: "150.00",
  payment_date: "2026-11-26",
  payment_method: "CASH",
  payment_status: "COMPLETED",
  receipt_number: "RCP-20261126-AB12CD34EF56",
  generated_at: "2026-11-26T10:00:00Z",
  created_at: "2026-11-26T10:00:00Z",
  updated_at: "2026-11-26T10:00:00Z",
  payment_details: {
    tenant_name: "Amina Tenant",
    tenant_email: "amina@example.com",
    tenant_phone: "+252 61 0000000",
    amount: "150.00",
    payment_date: "2026-11-26",
    reference_number: "CASH-001",
    payment_method: "CASH",
    notes: 'Cash received, "front desk"',
    status: "COMPLETED",
    allocations: [
      {
        property_name: "Harbor Homes",
        unit_number: "A-01",
        billing_period: "11/2026",
        charge_due_date: "2026-11-26",
        charge_amount: "250.00",
        amount_allocated: "150.00",
        current_balance: "100.00",
        charge_status: "PARTIALLY_PAID",
      },
    ],
  },
};

describe("receipt CSV export", () => {
  it("exports payment and allocation details as Excel-compatible CSV", () => {
    const csv = receiptToCsv(receipt);

    expect(csv.startsWith("\uFEFF")).toBe(true);
    expect(csv).toContain('"Receipt number"');
    expect(csv).toContain('"Amina Tenant","amina@example.com"');
    expect(csv).toContain('"Harbor Homes","A-01","11/2026"');
    expect(csv).toContain('"150.00","100.00","PARTIALLY_PAID"');
    expect(csv).toContain('"Cash received, ""front desk"""');
  });
});
