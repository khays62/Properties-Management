import type {
  PaymentAllocationInput,
  RentCharge,
} from "../types/finance";

type AllocatableCharge = Pick<
  RentCharge,
  "id" | "balance" | "due_date" | "billing_month" | "billing_year"
>;

function toCents(value: string | number): number {
  const normalized = String(value);
  if (!/^\d+(?:\.\d{1,2})?$/.test(normalized)) {
    throw new Error("A rent charge or payment amount is invalid.");
  }
  const [whole, fraction = ""] = normalized.split(".");
  return Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
}

export function formatCents(value: number): string {
  const whole = Math.floor(value / 100);
  const fraction = String(value % 100).padStart(2, "0");
  return `${whole}.${fraction}`;
}

export function getSelectedBalanceCents(
  charges: AllocatableCharge[],
  selectedChargeIds: string[],
): number {
  const selectedIds = new Set(selectedChargeIds);
  return charges.reduce(
    (total, charge) =>
      selectedIds.has(charge.id) ? total + toCents(charge.balance) : total,
    0,
  );
}

export function buildPaymentAllocations(
  charges: AllocatableCharge[],
  selectedChargeIds: string[],
  amount: string,
): PaymentAllocationInput[] | null {
  const amountCents = toCents(amount);
  const selectedIds = new Set(selectedChargeIds);
  const selectedCharges = charges
    .filter((charge) => selectedIds.has(charge.id))
    .sort(
      (left, right) =>
        left.due_date.localeCompare(right.due_date) ||
        left.billing_year - right.billing_year ||
        left.billing_month - right.billing_month,
    );
  const totalBalance = getSelectedBalanceCents(
    selectedCharges,
    selectedChargeIds,
  );
  if (amountCents <= 0 || amountCents > totalBalance) return null;

  let remaining = amountCents;
  const allocations: PaymentAllocationInput[] = [];
  for (const charge of selectedCharges) {
    const balance = toCents(charge.balance);
    if (balance <= 0) continue;
    const allocated = Math.min(balance, remaining);
    allocations.push({
      rent_charge: charge.id,
      amount_allocated: formatCents(allocated),
    });
    remaining -= allocated;
    if (remaining === 0) break;
  }
  return remaining === 0 ? allocations : null;
}
