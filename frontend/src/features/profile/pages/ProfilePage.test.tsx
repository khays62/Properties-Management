import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ProfilePage } from "./ProfilePage";

const mocks = vi.hoisted(() => ({
  fetchCurrentUser: vi.fn(),
  updateProfile: vi.fn(),
  profile: {
    email: "owner@example.com",
    role: "OWNER",
    first_name: "Ayaan",
    last_name: "Owner",
    phone_number: "",
    address: "",
    city: "",
    country: "",
    date_of_birth: null,
    emergency_contact: "",
  },
}));

vi.mock("../../../hooks/useAuth", () => ({
  useAuth: () => ({ fetchCurrentUser: mocks.fetchCurrentUser }),
}));

vi.mock("../hooks/useProfile", () => ({
  useCurrentProfile: () => ({
    data: mocks.profile,
    isLoading: false,
    isError: false,
  }),
  useUpdateCurrentProfile: () => ({
    mutateAsync: mocks.updateProfile,
    isPending: false,
  }),
}));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("ProfilePage", () => {
  it("shows account identity and saves updated profile details", async () => {
    const user = userEvent.setup();
    mocks.updateProfile.mockResolvedValue({});
    mocks.fetchCurrentUser.mockResolvedValue({});

    render(<ProfilePage />);

    expect(screen.getByLabelText("Email")).toHaveValue("owner@example.com");
    expect(screen.getByLabelText("Business role")).toHaveValue("Owner");

    await user.clear(screen.getByLabelText("First name"));
    await user.type(screen.getByLabelText("First name"), "Ayaan Nur");
    await user.click(screen.getByRole("button", { name: "Save profile" }));

    await waitFor(() => {
      expect(mocks.updateProfile).toHaveBeenCalledWith(
        expect.objectContaining({ first_name: "Ayaan Nur" }),
      );
      expect(mocks.fetchCurrentUser).toHaveBeenCalledOnce();
    });
  });
});
