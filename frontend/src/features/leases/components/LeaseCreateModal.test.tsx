import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  useLeaseApplicationOptions: vi.fn(),
  useListing: vi.fn(),
  useUnit: vi.fn(),
  onSave: vi.fn(),
}));

vi.mock("../hooks/useLeases", () => ({
  useLeaseApplicationOptions: mocks.useLeaseApplicationOptions,
}));

vi.mock("../../listings/hooks/useListings", () => ({
  useListing: mocks.useListing,
}));

vi.mock("../../units/hooks/useUnits", () => ({
  useUnit: mocks.useUnit,
}));

import { LeaseCreateModal } from "./LeaseCreateModal";

const applicationId = "4e82f780-2174-4d86-b37f-047b846d6b3f";
const listingId = "c5513a82-c7b3-41bd-bdae-9e7a70c6e8ac";
const listing = {
  id: listingId,
  title: "Test listing",
  status: "PUBLISHED",
  rent_amount: "725.00",
  deposit_amount: "500.00",
  unit: "996b7f24-8762-4c08-86e4-6835ed59a5e5",
};

beforeEach(() => {
  vi.clearAllMocks();
  mocks.onSave.mockResolvedValue({});
  mocks.useLeaseApplicationOptions.mockReturnValue({
    data: [
      {
        id: applicationId,
        listing: listingId,
        applicant: {
          first_name: "Amina",
          last_name: "Applicant",
          email: "amina@example.com",
        },
        move_in_date: "2027-01-01",
      },
    ],
    isError: false,
    isLoading: false,
    refetch: vi.fn(),
  });
  mocks.useListing.mockImplementation((id: string) => ({
    data: id ? listing : undefined,
    isError: false,
    isLoading: false,
    refetch: vi.fn(),
  }));
  mocks.useUnit.mockReturnValue({
    data: { id: "996b7f24-8762-4c08-86e4-6835ed59a5e5", status: "LISTED" },
    isError: false,
    isLoading: false,
    refetch: vi.fn(),
  });
});

afterEach(cleanup);

describe("LeaseCreateModal", () => {
  it("locks rent and deposit to listing amounts and submits those amounts", async () => {
    const user = userEvent.setup();
    render(
      <LeaseCreateModal
        open
        onClose={vi.fn()}
        onSave={mocks.onSave}
      />,
    );

    await user.selectOptions(
      screen.getByLabelText("Approved application"),
      applicationId,
    );
    const rent = screen.getByLabelText("Monthly rent");
    const deposit = screen.getByLabelText("Security deposit");

    await waitFor(() => {
      expect(rent).toHaveValue(725);
      expect(deposit).toHaveValue(500);
    });
    expect(rent).toBeDisabled();
    expect(deposit).toBeDisabled();
    expect(screen.getByLabelText("Payment due day")).not.toBeDisabled();

    fireEvent.change(screen.getByLabelText("Lease start date"), {
      target: { value: "2027-01-01" },
    });
    fireEvent.change(screen.getByLabelText("Lease end date"), {
      target: { value: "2028-01-01" },
    });
    await user.click(screen.getByRole("button", { name: "Create lease" }));

    await waitFor(() => {
      expect(mocks.onSave).toHaveBeenCalledWith(
        expect.objectContaining({
          application: applicationId,
          monthly_rent: "725.00",
          deposit_amount: "500.00",
          payment_due_day: 1,
        }),
      );
    });
  });
});
