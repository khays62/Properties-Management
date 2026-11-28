import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { PropertyAssignmentModal } from "./PropertyAssignmentModal";
import type { Property } from "../types/property";

const mocks = vi.hoisted(() => ({
  assign: vi.fn(),
  refetch: vi.fn(),
}));

vi.mock("../hooks/useProperties", () => ({
  useAssignPropertyManager: () => ({
    mutateAsync: mocks.assign,
    isPending: false,
  }),
  usePropertyManagerOptions: () => ({
    data: [
      {
        email: "hodan@example.com",
        first_name: "Hodan",
        last_name: "Manager",
        full_name: "Hodan Manager",
      },
    ],
    isLoading: false,
    isError: false,
    refetch: mocks.refetch,
  }),
}));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const property: Property = {
  id: "c5513a82-c7b3-41bd-bdae-9e7a70c6e8ac",
  owner: "6de0f86d-23a9-4ad3-98d7-c1f29c9ea42b",
  name: "Harbor View",
  code: "HV-01",
  description: "",
  address: "10 Harbor Road",
  city: "Mogadishu",
  country: "Somalia",
  status: "ACTIVE",
  unit_count: 0,
  created_at: "2026-01-01T00:00:00Z",
  updated_at: "2026-01-01T00:00:00Z",
};

describe("PropertyAssignmentModal", () => {
  it("assigns an active manager selected by name", async () => {
    const user = userEvent.setup();
    mocks.assign.mockResolvedValue({});

    render(
      <PropertyAssignmentModal
        property={property}
        onClose={vi.fn()}
      />,
    );

    await user.selectOptions(
      screen.getByLabelText("Property manager"),
      "hodan@example.com",
    );
    await user.click(screen.getByRole("button", { name: "Assign manager" }));

    await waitFor(() => {
      expect(mocks.assign).toHaveBeenCalledWith({
        propertyId: property.id,
        managerEmail: "hodan@example.com",
      });
    });
  });
});
