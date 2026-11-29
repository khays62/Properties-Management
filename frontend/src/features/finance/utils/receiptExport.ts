import type { ReceiptDetails } from "../types/finance";

function csvCell(value: string | number | null | undefined): string {
  return `"${String(value ?? "").replace(/"/g, '""')}"`;
}

export function receiptToCsv(receipt: ReceiptDetails): string {
  const headers = [
    "Receipt number",
    "Generated at",
    "Tenant",
    "Tenant email",
    "Tenant phone",
    "Payment reference",
    "Payment date",
    "Payment method",
    "Payment status",
    "Amount received",
    "Property",
    "Unit",
    "Billing period",
    "Charge due date",
    "Charge amount",
    "Amount allocated",
    "Current charge balance",
    "Charge status",
    "Notes",
  ];
  const allocations = receipt.payment_details.allocations;
  const rows = allocations.length > 0 ? allocations : [null];
  const lines = rows.map((allocation) => [
    receipt.receipt_number,
    receipt.generated_at,
    receipt.payment_details.tenant_name,
    receipt.payment_details.tenant_email,
    receipt.payment_details.tenant_phone,
    receipt.payment_details.reference_number,
    receipt.payment_details.payment_date,
    receipt.payment_details.payment_method,
    receipt.payment_details.status,
    receipt.payment_details.amount,
    allocation?.property_name,
    allocation?.unit_number,
    allocation?.billing_period,
    allocation?.charge_due_date,
    allocation?.charge_amount,
    allocation?.amount_allocated,
    allocation?.current_balance,
    allocation?.charge_status,
    receipt.payment_details.notes,
  ]);

  return `\uFEFF${[headers, ...lines]
    .map((row) => row.map(csvCell).join(","))
    .join("\r\n")}`;
}

export function downloadReceiptCsv(receipt: ReceiptDetails): void {
  const blob = new Blob([receiptToCsv(receipt)], {
    type: "text/csv;charset=utf-8;",
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `${receipt.receipt_number.replace(/[^\w.-]/g, "_")}.csv`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 0);
}
