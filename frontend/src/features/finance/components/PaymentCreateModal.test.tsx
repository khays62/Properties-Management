import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  useAllRentCharges: vi.fn(),
  useFinanceLeaseOptions: vi.fn(),
}));

vi.mock("../hooks/useFinance", () => ({
  useAllRentCharges: mocks.useAllRentCharges,
  useFinanceLeaseOptions: mocks.useFinanceLeaseOptions,
}));

import { PaymentCreateModal } from "./PaymentCreateModal";

const tenantId = "996b7f24-8762-4c08-86e4-6835ed59a5e5";
const marchCharge = {
  id: "c34393f5-bef4-4420-9eae-6e8d19b18613",
  tenant: tenantId,
  billing_month: 3,
  billing_year: 2026,
  amount: "800.00",
  balance: "800.00",
  due_date: "2026-03-01",
  status: "PENDING",
};
const aprilCharge = {
  ...marchCharge,
  id: "d44393f5-bef4-4420-9eae-6e8d19b18613",
  billing_month: 4,
  due_date: "2026-04-01",
};

beforeEach(() => {
  mocks.useFinanceLeaseOptions.mockReturnValue({
    data: [
      {
        id: "6de0f86d-23a9-4ad3-98d7-c1f29c9ea42b",
        tenant: tenantId,
        tenant_name: "Amina Tenant",
        tenant_email: "amina@example.com",
      },
    ],
    isError: false,
    isLoading: false,
    refetch: vi.fn(),
  });
  mocks.useAllRentCharges.mockImplementation(
    (params: { tenant?: string }) => ({
      data: params.tenant ? [aprilCharge, marchCharge] : [],
      isError: false,
      isLoading: false,
      refetch: vi.fn(),
    }),
  );
});

afterEach(cleanup);

describe("PaymentCreateModal", () => {
  it("fills the amount with the full selected balance", async () => {
    const user = userEvent.setup();
    const onSave = vi.fn().mockResolvedValue(undefined);
    render(
      <PaymentCreateModal
        open
        canSelectTenant
        onClose={vi.fn()}
        onSave={onSave}
      />,
    );

    await user.selectOptions(
      screen.getByRole("combobox", { name: "Tenant" }),
      tenantId,
    );
    await user.click(
      await screen.findByRole("checkbox", { name: /3\/2026/ }),
    );

    const amountInput = screen.getByRole("spinbutton", {
      name: "Amount received",
    });
    await waitFor(() => expect(amountInput).toHaveValue(800));
    expect(amountInput).toHaveAttribute("readonly");

    await user.type(
      screen.getByRole("textbox", { name: "Payment reference" }),
      "CASH-RECEIPT-001",
    );
    await user.click(
      screen.getByRole("button", { name: "Record and allocate payment" }),
    );

    await waitFor(() => {
      expect(onSave).toHaveBeenCalledWith(
        expect.objectContaining({
          amount: "800.00",
          allocations: [
            {
              rent_charge: marchCharge.id,
              amount_allocated: "800.00",
            },
          ],
        }),
      );
    });
  });

  it("previews and submits a partial payment split oldest-charge-first", async () => {
    const user = userEvent.setup();
    const onSave = vi.fn().mockResolvedValue(undefined);
    render(
      <PaymentCreateModal
        open
        canSelectTenant
        onClose={vi.fn()}
        onSave={onSave}
      />,
    );

    await user.selectOptions(
      screen.getByRole("combobox", { name: "Tenant" }),
      tenantId,
    );
    const marchCheckbox = await screen.findByRole("checkbox", {
      name: /3\/2026/,
    });
    const aprilCheckbox = screen.getByRole("checkbox", {
      name: /4\/2026/,
    });
    await user.click(marchCheckbox);
    await user.click(aprilCheckbox);
    await user.click(
      screen.getByRole("radio", { name: /Partial payment/ }),
    );

    const amountInput = screen.getByRole("spinbutton", {
      name: "Amount received",
    });
    await user.clear(amountInput);
    await user.type(amountInput, "1000");
    await user.type(
      screen.getByRole("textbox", { name: "Payment reference" }),
      "EVC-123456",
    );
    await user.click(
      screen.getByRole("button", { name: "Record and allocate payment" }),
    );

    await waitFor(() => {
      expect(onSave).toHaveBeenCalledWith(
        expect.objectContaining({
          tenant: tenantId,
          amount: "1000",
          reference_number: "EVC-123456",
          allocations: [
            {
              rent_charge: marchCharge.id,
              amount_allocated: "800.00",
            },
            {
              rent_charge: aprilCharge.id,
              amount_allocated: "200.00",
            },
          ],
        }),
      );
    });
  });
});
