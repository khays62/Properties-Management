import {
  useEffect,
  useMemo,
  useState,
  type ChangeEvent,
} from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, useWatch } from "react-hook-form";
import { z } from "zod";

import { EmptyState } from "../../../components/feedback/EmptyState";
import { ErrorState } from "../../../components/feedback/ErrorState";
import { LoadingState } from "../../../components/feedback/LoadingState";
import { CurrencyField, DateField, NotesField, TenantSelector } from "../../../components/form";
import { EntitySelector } from "../../../components/form/EntitySelector";
import { FormModal } from "../../../components/overlays/FormModal";
import { Input } from "../../../components/ui/Input";
import { getFinanceErrorMessage } from "../api/finance.api";
import { useAllRentCharges, useFinanceLeaseOptions } from "../hooks/useFinance";
import {
  PAYMENT_METHODS,
  type PaymentCreateAndAllocateInput,
  type PaymentMethod,
  type RentCharge,
} from "../types/finance";
import {
  buildPaymentAllocations,
  formatCents,
  getSelectedBalanceCents,
} from "../utils/paymentAllocations";
import { getBusinessDate } from "../utils/actions";

const schema = z.object({
  tenant: z.string().uuid("Select or enter a valid tenant."),
  amount: z
    .string()
    .trim()
    .regex(/^\d{1,10}(?:\.\d{1,2})?$/, "Enter a valid amount.")
    .refine((value) => Number(value) > 0, "Amount must be greater than zero."),
  payment_date: z.string().min(1, "Payment date is required."),
  reference_number: z
    .string()
    .trim()
    .min(1, "Enter the transaction or cash receipt reference.")
    .max(100),
  payment_method: z.enum(PAYMENT_METHODS),
  notes: z.string(),
});

type FormValues = z.infer<typeof schema>;
type PaymentMode = "FULL" | "PARTIAL";

const METHODS = [
  { value: "CASH", label: "Cash" },
  { value: "BANK_TRANSFER", label: "Bank transfer" },
  { value: "MOBILE_MONEY", label: "Mobile money" },
  { value: "CARD", label: "Card" },
] satisfies { value: PaymentMethod; label: string }[];

export interface PaymentCreateModalProps {
  open: boolean;
  canSelectTenant: boolean;
  isSaving?: boolean;
  onClose: () => void;
  onSave: (values: PaymentCreateAndAllocateInput) => Promise<unknown>;
  onSaved?: () => void;
}

function isOpenCharge(charge: RentCharge): boolean {
  return charge.status !== "PAID" && charge.status !== "CANCELLED" &&
    Number(charge.balance) > 0;
}

function chargeTitle(charge: RentCharge): string {
  return `${charge.billing_month}/${charge.billing_year} · ${charge.status.replace(/_/g, " ")}`;
}

function formatDueDate(value: string): string {
  const date = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("en", {
    dateStyle: "medium",
    timeZone: "Africa/Mogadishu",
  }).format(date);
}

export function PaymentCreateModal({
  canSelectTenant,
  isSaving = false,
  onClose,
  onSave,
  onSaved,
  open,
}: PaymentCreateModalProps) {
  const leasesQuery = useFinanceLeaseOptions(open && canSelectTenant);
  const tenants = useMemo(() => {
    const tenantIds = new Set(
      (leasesQuery.data ?? []).map((lease) => lease.tenant),
    );
    return [...tenantIds].map((id) => {
      const lease = leasesQuery.data?.find((item) => item.tenant === id);
      return {
        value: id,
        label: lease?.tenant_name || lease?.tenant_email || "Tenant",
      };
    });
  }, [leasesQuery.data]);
  const [submissionError, setSubmissionError] = useState<string | null>(null);
  const [paymentMode, setPaymentMode] = useState<PaymentMode>("FULL");
  const [selectedChargeIds, setSelectedChargeIds] = useState<string[]>([]);
  const {
    control,
    formState: { errors, isSubmitting },
    handleSubmit,
    register,
    reset,
    setValue,
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      tenant: "",
      amount: "",
      payment_date: getBusinessDate(),
      reference_number: "",
      payment_method: "MOBILE_MONEY",
      notes: "",
    },
  });
  const tenantId = useWatch({ control, name: "tenant" });
  const amount = useWatch({ control, name: "amount" });
  const tenantField = register("tenant");
  const chargesQuery = useAllRentCharges(
    { tenant: tenantId || undefined },
    open && Boolean(tenantId),
  );
  const openCharges = useMemo(
    () =>
      (chargesQuery.data ?? [])
        .filter(isOpenCharge)
        .sort((left, right) => left.due_date.localeCompare(right.due_date)),
    [chargesQuery.data],
  );
  const selectedBalanceCents = getSelectedBalanceCents(
    openCharges,
    selectedChargeIds,
  );
  const amountCents = /^\d{1,10}(?:\.\d{1,2})?$/.test(amount)
    ? Math.round(Number(amount) * 100)
    : 0;
  const previewAllocations =
    amountCents > 0
      ? buildPaymentAllocations(openCharges, selectedChargeIds, amount)
      : null;

  useEffect(() => {
    if (paymentMode === "FULL") {
      setValue(
        "amount",
        selectedBalanceCents > 0 ? formatCents(selectedBalanceCents) : "",
      );
    }
  }, [paymentMode, selectedBalanceCents, setValue]);

  function close() {
    setSubmissionError(null);
    setSelectedChargeIds([]);
    setPaymentMode("FULL");
    reset({
      tenant: "",
      amount: "",
      payment_date: getBusinessDate(),
      reference_number: "",
      payment_method: "MOBILE_MONEY",
      notes: "",
    });
    onClose();
  }

  function handleTenantChange(
    event: ChangeEvent<HTMLInputElement | HTMLSelectElement>,
  ) {
    void tenantField.onChange(event);
    setSelectedChargeIds([]);
    setValue("amount", "");
    setSubmissionError(null);
  }

  function toggleCharge(chargeId: string) {
    setSelectedChargeIds((current) =>
      current.includes(chargeId)
        ? current.filter((id) => id !== chargeId)
        : [...current, chargeId],
    );
  }

  function changePaymentMode(mode: PaymentMode) {
    setPaymentMode(mode);
    if (selectedBalanceCents > 0) {
      setValue("amount", formatCents(selectedBalanceCents));
    }
  }

  const submit = handleSubmit(async (values) => {
    setSubmissionError(null);
    if (selectedChargeIds.length === 0) {
      setSubmissionError("Select at least one unpaid rent charge.");
      return;
    }
    if (amountCents > selectedBalanceCents) {
      setSubmissionError(
        "Payment amount cannot exceed the selected charges' outstanding balance.",
      );
      return;
    }
    const allocations = buildPaymentAllocations(
      openCharges,
      selectedChargeIds,
      values.amount,
    );
    if (!allocations?.length) {
      setSubmissionError(
        "Enter a valid payment amount for the selected rent charges.",
      );
      return;
    }

    try {
      await onSave({ ...values, allocations });
      onSaved?.();
      close();
    } catch (error) {
      setSubmissionError(getFinanceErrorMessage(error));
    }
  });

  return (
    <FormModal
      open={open}
      title="Record rent payment"
      description="Choose the tenant's unpaid rent charges. The payment will be allocated to the oldest selected due date first, and a receipt will be generated after it is saved."
      onClose={close}
      onSubmit={(event) => void submit(event)}
      submitLabel="Record and allocate payment"
      isSubmitting={isSaving || isSubmitting}
      error={submissionError}
    >
      {canSelectTenant ? (
        leasesQuery.isLoading ? (
          <LoadingState
            label="Loading tenants"
            message="Loading tenants with accessible lease records…"
          />
        ) : leasesQuery.isError ? (
          <ErrorState
            title="Unable to load tenants"
            description={getFinanceErrorMessage(leasesQuery.error)}
            onRetry={() => void leasesQuery.refetch()}
          />
        ) : tenants.length === 0 ? (
          <EmptyState
            title="No tenant records available"
            description="A tenant with an accessible lease is required to record a payment."
          />
        ) : (
          <EntitySelector
            label="Tenant"
            required
            options={tenants}
            error={errors.tenant?.message}
            {...tenantField}
            onChange={handleTenantChange}
          />
        )
      ) : (
        <Input
          label="Tenant"
          required
          placeholder="Enter the tenant reference"
          error={errors.tenant?.message}
          {...tenantField}
          onChange={handleTenantChange}
        />
      )}

      {tenantId && (
        <section className="space-y-3" aria-label="Unpaid rent charges">
          <div>
            <h3 className="text-sm font-semibold text-[var(--color-text)]">
              Unpaid rent charges
            </h3>
            <p className="mt-1 text-sm text-[var(--color-text-muted)]">
              Select one or more charges. Selected balance:{" "}
              {formatCents(selectedBalanceCents)}
            </p>
          </div>
          {chargesQuery.isLoading ? (
            <LoadingState
              label="Loading rent charges"
              message="Loading this tenant's outstanding charges…"
            />
          ) : chargesQuery.isError ? (
            <ErrorState
              title="Unable to load rent charges"
              description={getFinanceErrorMessage(chargesQuery.error)}
              onRetry={() => void chargesQuery.refetch()}
            />
          ) : openCharges.length === 0 ? (
            <EmptyState
              title="No outstanding rent charges"
              description="Generate a rent charge before recording a rent payment."
            />
          ) : (
            <div className="space-y-2">
              {openCharges.map((charge) => (
                <label
                  key={charge.id}
                  className="flex cursor-pointer items-start gap-3 rounded-lg border border-[var(--color-border)] p-3"
                >
                  <input
                    type="checkbox"
                    className="mt-1 h-4 w-4 accent-omni-blue"
                    checked={selectedChargeIds.includes(charge.id)}
                    onChange={() => toggleCharge(charge.id)}
                    aria-label={`Select rent charge ${chargeTitle(charge)}`}
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block font-medium text-[var(--color-text)]">
                      {chargeTitle(charge)}
                    </span>
                    <span className="mt-1 block text-sm text-[var(--color-text-muted)]">
                      Due {formatDueDate(charge.due_date)} · Remaining balance{" "}
                      {charge.balance}
                    </span>
                  </span>
                </label>
              ))}
            </div>
          )}
        </section>
      )}

      <fieldset className="space-y-2">
        <legend className="text-sm font-medium text-[var(--color-text)]">
          Payment amount
        </legend>
        <div className="flex flex-col gap-2 text-sm text-[var(--color-text)] sm:flex-row sm:flex-wrap sm:gap-x-6">
          <label className="flex items-start gap-2">
            <input
              type="radio"
              name="payment-mode"
              checked={paymentMode === "FULL"}
              onChange={() => changePaymentMode("FULL")}
              className="mt-1 accent-omni-blue"
            />
            Full payment — use the selected charges' total balance
          </label>
          <label className="flex items-start gap-2">
            <input
              type="radio"
              name="payment-mode"
              checked={paymentMode === "PARTIAL"}
              onChange={() => changePaymentMode("PARTIAL")}
              className="mt-1 accent-omni-blue"
            />
            Partial payment — enter the amount received
          </label>
        </div>
        <CurrencyField
          label="Amount received"
          min="0.01"
          required
          readOnly={paymentMode === "FULL"}
          error={errors.amount?.message}
          {...register("amount")}
        />
        {selectedChargeIds.length > 0 &&
          amountCents > selectedBalanceCents && (
            <p className="text-sm text-[var(--color-danger)]" role="alert">
              Amount cannot exceed the selected charges' total balance.
            </p>
          )}
        {previewAllocations && (
          <div className="rounded-lg bg-[var(--color-surface-subtle)] p-3 text-sm">
            <p className="font-medium">Allocation preview · oldest due first</p>
            <ul className="mt-2 space-y-1">
              {previewAllocations.map((allocation) => {
                const charge = openCharges.find(
                  (item) => item.id === allocation.rent_charge,
                );
                return (
                  <li key={allocation.rent_charge}>
                    {charge ? chargeTitle(charge) : "Rent charge"}:{" "}
                    {allocation.amount_allocated}
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </fieldset>

      <DateField
        label="Payment date"
        required
        error={errors.payment_date?.message}
        {...register("payment_date")}
      />
      <Input
        label="Payment reference"
        helperText="Use the EVC/bank transaction ID, or the cash receipt number."
        maxLength={100}
        required
        error={errors.reference_number?.message}
        {...register("reference_number")}
      />
      <TenantSelector
        label="Payment method"
        required
        options={METHODS}
        error={errors.payment_method?.message}
        {...register("payment_method")}
      />
      <NotesField
        label="Notes"
        error={errors.notes?.message}
        {...register("notes")}
      />
    </FormModal>
  );
}
