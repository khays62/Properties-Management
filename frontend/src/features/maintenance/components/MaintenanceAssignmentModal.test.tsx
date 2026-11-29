import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  useAuth: vi.fn(),
  useMaintenanceManagerOptions: vi.fn(),
}));

vi.mock("../../../hooks/useAuth", () => ({
  useAuth: mocks.useAuth,
}));

vi.mock("../hooks/useMaintenance", () => ({
  useMaintenanceManagerOptions: mocks.useMaintenanceManagerOptions,
}));

import { MaintenanceAssignmentModal } from "./MaintenanceAssignmentModal";
import type { MaintenanceTicket } from "../types/maintenance";

const ticket: MaintenanceTicket = {
  id: "c5513a82-c7b3-41bd-bdae-9e7a70c6e8ac",
  tenant: "d5513a82-c7b3-41bd-bdae-9e7a70c6e8ac",
  tenant_name: "Amina Tenant",
  unit: "e5513a82-c7b3-41bd-bdae-9e7a70c6e8ac",
  unit_number: "A-101",
  property_name: "Harbor View",
  title: "Leaking kitchen sink",
  description: "Water is leaking under the sink.",
  category: "PLUMBING",
  priority: "HIGH",
  assigned_to: null,
  resolution_notes: "",
  status: "OPEN",
  created_at: "2026-01-01T00:00:00Z",
  updated_at: "2026-01-01T00:00:00Z",
};

const manager = {
  id: "f5513a82-c7b3-41bd-bdae-9e7a70c6e8ac",
  first_name: "Ahmed",
  last_name: "Ali",
  email: "ahmed@example.com",
  full_name: "Ahmed Ali",
};

beforeEach(() => {
  mocks.useAuth.mockReturnValue({
    user: {
      id: "a5513a82-c7b3-41bd-bdae-9e7a70c6e8ac",
      first_name: "Owner",
      last_name: "User",
      email: "owner@example.com",
      role: "OWNER",
    },
  });
  mocks.useMaintenanceManagerOptions.mockReturnValue({
    data: [manager],
    error: null,
    isError: false,
    isLoading: false,
    refetch: vi.fn(),
  });
});

afterEach(cleanup);

describe("MaintenanceAssignmentModal", () => {
  it("offers property managers by name and email without showing their IDs", async () => {
    const user = userEvent.setup();
    const onSave = vi.fn().mockResolvedValue(undefined);
    render(
      <MaintenanceAssignmentModal
        ticket={ticket}
        onClose={vi.fn()}
        onSave={onSave}
      />,
    );

    const managerSelector = screen.getByRole("combobox", {
      name: "Property manager",
    });
    expect(managerSelector).toHaveTextContent("Ahmed Ali · ahmed@example.com");
    expect(managerSelector).not.toHaveTextContent(manager.id);

    await user.selectOptions(managerSelector, manager.id);
    await user.click(screen.getByRole("button", { name: "Assign ticket" }));

    await waitFor(() => {
      expect(onSave).toHaveBeenCalledWith({
        assigned_to: manager.id,
        notes: "",
      });
    });
  });

  it("shows a manager's name instead of the account UUID", () => {
    mocks.useAuth.mockReturnValue({
      user: {
        id: manager.id,
        first_name: manager.first_name,
        last_name: manager.last_name,
        email: manager.email,
        role: "PROPERTY_MANAGER",
      },
    });

    render(
      <MaintenanceAssignmentModal
        ticket={ticket}
        onClose={vi.fn()}
        onSave={vi.fn().mockResolvedValue(undefined)}
      />,
    );

    expect(screen.getByLabelText("Assigned property manager")).toHaveValue(
      "Ahmed Ali",
    );
    expect(screen.queryByText(manager.id)).not.toBeInTheDocument();
  });

  it("blocks assignment when the property has no assigned managers", () => {
    mocks.useMaintenanceManagerOptions.mockReturnValue({
      data: [],
      error: null,
      isError: false,
      isLoading: false,
      refetch: vi.fn(),
    });

    render(
      <MaintenanceAssignmentModal
        ticket={ticket}
        onClose={vi.fn()}
        onSave={vi.fn().mockResolvedValue(undefined)}
      />,
    );

    expect(
      screen.getByText("No managers assigned to this property"),
    ).toBeVisible();
    expect(screen.getByRole("button", { name: "Assign ticket" })).toBeDisabled();
  });
});
