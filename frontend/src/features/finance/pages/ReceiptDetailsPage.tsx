import { Link, useLocation, useParams } from "react-router-dom";

import { Breadcrumbs, PageHeader } from "../../../components/data";
import { ErrorState } from "../../../components/feedback/ErrorState";
import { LoadingState } from "../../../components/feedback/LoadingState";
import { Button } from "../../../components/ui/Button";
import { Card } from "../../../components/ui/Card";
import { StatusBadge } from "../../../components/ui/StatusBadge";
import { getListReturnPath } from "../../../utils/navigation";
import { getFinanceErrorMessage } from "../api/finance.api";
import { FinanceNavigation } from "../components/FinanceNavigation";
import { useReceipt } from "../hooks/useFinance";
import { downloadReceiptCsv } from "../utils/receiptExport";
import "../styles/receiptPrint.css";

function formatDate(value: string): string {
  const date = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("en", {
    dateStyle: "long",
    timeZone: "Africa/Mogadishu",
  }).format(date);
}

function formatDateTime(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("en", {
    dateStyle: "long",
    timeStyle: "short",
    timeZone: "Africa/Mogadishu",
  }).format(date);
}

function formatBillingPeriod(value: string): string {
  const [month, year] = value.split("/").map(Number);
  if (!month || !year) return value;
  return new Intl.DateTimeFormat("en", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(year, month - 1, 1)));
}

function formatMethod(value: string): string {
  return value.replace(/_/g, " ").toLowerCase().replace(/\b\w/g, (letter) =>
    letter.toUpperCase(),
  );
}

export function ReceiptDetailsPage() {
  const { receiptId = "" } = useParams<{ receiptId: string }>();
  const location = useLocation();
  const query = useReceipt(receiptId);
  const receipt = query.data;
  const listPath = getListReturnPath(
    location.state,
    "/finance/receipts",
    "/finance/receipts",
  );
  const breadcrumbs = (
    <Breadcrumbs
      items={[
        { label: "Receipts", href: listPath },
        {
          label: receipt?.receipt_number ?? "Receipt details",
          current: true,
        },
      ]}
    />
  );

  if (query.isLoading) {
    return (
      <div className="space-y-6 py-6">
        <FinanceNavigation />
        {breadcrumbs}
        <LoadingState label="Loading receipt" message="Loading receipt…" />
      </div>
    );
  }

  if (query.isError || !receipt) {
    return (
      <div className="space-y-6 py-6">
        <FinanceNavigation />
        {breadcrumbs}
        <ErrorState
          title="Unable to load receipt"
          description={
            query.error
              ? getFinanceErrorMessage(query.error)
              : "The receipt could not be found."
          }
          onRetry={() => void query.refetch()}
        />
      </div>
    );
  }

  const payment = receipt.payment_details;

  return (
    <div className="space-y-6 py-6">
      <FinanceNavigation />
      <div className="receipt-print-hide">{breadcrumbs}</div>
      <PageHeader
        title="Receipt details"
        subtitle="Payment confirmation and the rent charges covered by this payment."
        actions={
          <>
            <Button type="button" variant="secondary" onClick={() => window.print()}>
              Print / Save as PDF
            </Button>
            <Button type="button" onClick={() => downloadReceiptCsv(receipt)}>
              Download CSV for Excel
            </Button>
          </>
        }
        className="receipt-print-hide"
      />
      <div className="receipt-print-area">
        <Card className="space-y-8 border border-[var(--color-border)] bg-white p-6 text-text-primary shadow-none sm:p-8">
          <div className="flex flex-wrap items-start justify-between gap-6 border-b border-[var(--color-border)] pb-6">
            <div>
              <p className="text-sm font-semibold uppercase tracking-wide text-omni-blue">
                OmniProperties
              </p>
              <h1 className="mt-2 text-2xl font-bold">Payment receipt</h1>
              <p className="mt-1 text-sm text-text-secondary">
                Generated {formatDateTime(receipt.generated_at)}
              </p>
            </div>
            <div className="min-w-48">
              <p className="text-sm text-text-secondary">Receipt number</p>
              <p className="mt-1 font-semibold">{receipt.receipt_number}</p>
              <div className="mt-3">
                <StatusBadge status={payment.status} />
              </div>
            </div>
          </div>

          <section className="space-y-3">
            <h2 className="text-base font-semibold">Received from</h2>
            <dl className="grid gap-x-8 gap-y-3 sm:grid-cols-2">
              <div>
                <dt className="text-sm text-text-secondary">Tenant</dt>
                <dd className="mt-1 font-medium">{payment.tenant_name}</dd>
              </div>
              <div>
                <dt className="text-sm text-text-secondary">Email</dt>
                <dd className="mt-1 font-medium">{payment.tenant_email}</dd>
              </div>
              <div>
                <dt className="text-sm text-text-secondary">Phone</dt>
                <dd className="mt-1 font-medium">
                  {payment.tenant_phone || "Not provided"}
                </dd>
              </div>
            </dl>
          </section>

          <section className="space-y-3">
            <h2 className="text-base font-semibold">Payment</h2>
            <dl className="grid gap-x-8 gap-y-3 sm:grid-cols-2 lg:grid-cols-3">
              <div>
                <dt className="text-sm text-text-secondary">Amount received</dt>
                <dd className="mt-1 text-lg font-semibold">{payment.amount}</dd>
              </div>
              <div>
                <dt className="text-sm text-text-secondary">Payment reference</dt>
                <dd className="mt-1 font-medium">{payment.reference_number}</dd>
              </div>
              <div>
                <dt className="text-sm text-text-secondary">Payment date</dt>
                <dd className="mt-1 font-medium">
                  {formatDate(payment.payment_date)}
                </dd>
              </div>
              <div>
                <dt className="text-sm text-text-secondary">Payment method</dt>
                <dd className="mt-1 font-medium">
                  {formatMethod(payment.payment_method)}
                </dd>
              </div>
              <div className="sm:col-span-2">
                <dt className="text-sm text-text-secondary">Notes</dt>
                <dd className="mt-1 whitespace-pre-wrap">
                  {payment.notes || "No notes provided."}
                </dd>
              </div>
            </dl>
          </section>

          <section className="space-y-3">
            <div>
              <h2 className="text-base font-semibold">Rent charges covered</h2>
              <p className="text-sm text-text-secondary">
                Each row shows how much of this payment was applied to a charge.
                Current balance reflects the charge now, including later payments.
              </p>
            </div>
            <div className="receipt-charge-table-scroll overflow-x-auto">
              <table className="receipt-charge-table w-full min-w-[900px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-[var(--color-border)]">
                    <th className="py-3 pr-4 font-semibold">Property / unit</th>
                    <th className="py-3 pr-4 font-semibold">Billing period</th>
                    <th className="py-3 pr-4 font-semibold">Due date</th>
                    <th className="py-3 pr-4 text-right font-semibold">
                      Charge amount
                    </th>
                    <th className="py-3 pr-4 text-right font-semibold">
                      Paid from this receipt
                    </th>
                    <th className="py-3 text-right font-semibold">
                      Current balance
                    </th>
                    <th className="py-3 pl-4 font-semibold">Charge status</th>
                  </tr>
                </thead>
                <tbody>
                  {payment.allocations.map((allocation, index) => (
                    <tr
                      key={`${allocation.billing_period}-${allocation.unit_number}-${index}`}
                      className="border-b border-[var(--color-border)] last:border-0"
                    >
                      <td className="py-3 pr-4">
                        <span className="block font-medium">
                          {allocation.property_name}
                        </span>
                        <span className="text-text-secondary">
                          Unit {allocation.unit_number}
                        </span>
                      </td>
                      <td className="py-3 pr-4">
                        {formatBillingPeriod(allocation.billing_period)}
                      </td>
                      <td className="py-3 pr-4">
                        {formatDate(allocation.charge_due_date)}
                      </td>
                      <td className="py-3 pr-4 text-right">
                        {allocation.charge_amount}
                      </td>
                      <td className="py-3 pr-4 text-right font-semibold">
                        {allocation.amount_allocated}
                      </td>
                      <td className="py-3 text-right">
                        {allocation.current_balance}
                      </td>
                      <td className="py-3 pl-4">
                        {formatMethod(allocation.charge_status)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <p className="border-t border-[var(--color-border)] pt-4 text-xs text-text-secondary">
            This receipt confirms the payment recorded above. It is not a
            statement that every rent charge is fully paid.
          </p>
        </Card>
      </div>
      <div className="receipt-print-hide">
        <Link
          to={`/finance/payments/${receipt.payment}`}
          className="font-medium text-omni-blue hover:underline"
        >
          View payment details: {receipt.payment_reference_number}
        </Link>
      </div>
    </div>
  );
}
