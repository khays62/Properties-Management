import { beforeEach, describe, expect, it, vi } from "vitest";

const { get, patch, post } = vi.hoisted(() => ({
  get: vi.fn(),
  patch: vi.fn(),
  post: vi.fn(),
}));

vi.mock("../../../services/api", () => ({
  api: { get, patch, post },
}));

import {
  createAndAllocatePayment,
  createRentSchedule,
  fetchAllLeaseOptions,
  fetchRentSchedules,
  updateRentSchedule,
} from "../api/finance.api";

const schedule = {
  id: "c5513a82-c7b3-41bd-bdae-9e7a70c6e8ac",
  lease: "6de0f86d-23a9-4ad3-98d7-c1f29c9ea42b",
  due_day: 15,
  frequency: "MONTHLY",
  is_active: true,
  created_at: "2026-11-26T00:00:00Z",
  updated_at: "2026-11-26T00:00:00Z",
};

const leaseOption = {
  id: "6de0f86d-23a9-4ad3-98d7-c1f29c9ea42b",
  tenant: "996b7f24-8762-4c08-86e4-6835ed59a5e5",
  tenant_name: "Amina Tenant",
  tenant_email: "amina@example.com",
  lease_label: "Amina Tenant - Unit A-101",
  unit_number: "A-101",
  property_name: "Harbor View",
  deposit_amount: "800.00",
  payment_due_day: 15,
  status: "ACTIVE",
};

const recordedPayment = {
  id: "c5513a82-c7b3-41bd-bdae-9e7a70c6e8ac",
  tenant: "996b7f24-8762-4c08-86e4-6835ed59a5e5",
  tenant_name: "Amina Tenant",
  amount: "1000.00",
  payment_date: "2026-11-29",
  reference_number: "EVC-123456",
  payment_method: "MOBILE_MONEY",
  notes: "",
  status: "COMPLETED",
  created_at: "2026-11-29T00:00:00Z",
  updated_at: "2026-11-29T00:00:00Z",
  allocations: [
    {
      id: "6de0f86d-23a9-4ad3-98d7-c1f29c9ea42b",
      payment: "c5513a82-c7b3-41bd-bdae-9e7a70c6e8ac",
      rent_charge: "c34393f5-bef4-4420-9eae-6e8d19b18613",
      amount_allocated: "1000.00",
    },
  ],
};

beforeEach(() => {
  vi.clearAllMocks();
});

describe("RentSchedule API", () => {
  it("loads finance-scoped lease options rather than the lease-management API", async () => {
    get.mockResolvedValue({
      data: { count: 1, results: [leaseOption] },
    });

    await expect(fetchAllLeaseOptions()).resolves.toEqual([leaseOption]);
    expect(get).toHaveBeenCalledWith("lease-options/", {
      params: { page: 1 },
    });
  });

  it("lists schedules using only the supported pagination parameter", async () => {
    get.mockResolvedValue({
      data: { count: 1, results: [schedule] },
    });

    await expect(fetchRentSchedules({ page: 2 })).resolves.toEqual({
      count: 1,
      results: [schedule],
    });
    expect(get).toHaveBeenCalledWith("rent-schedules/", {
      params: { page: 2 },
    });
  });

  it("creates a schedule with backend-supported fields", async () => {
    post.mockResolvedValue({ data: schedule });

    await expect(
      createRentSchedule({
        lease: schedule.lease,
        due_day: 15,
        frequency: "MONTHLY",
        is_active: true,
      }),
    ).resolves.toEqual(schedule);
    expect(post).toHaveBeenCalledWith("rent-schedules/", {
      lease: schedule.lease,
      due_day: 15,
      frequency: "MONTHLY",
      is_active: true,
    });
  });

  it("records and allocates a payment in one finance request", async () => {
    post.mockResolvedValue({ data: recordedPayment });
    const values = {
      tenant: recordedPayment.tenant,
      amount: recordedPayment.amount,
      payment_date: recordedPayment.payment_date,
      reference_number: recordedPayment.reference_number,
      payment_method: "MOBILE_MONEY" as const,
      notes: "",
      allocations: [
        {
          rent_charge: recordedPayment.allocations[0].rent_charge,
          amount_allocated: recordedPayment.allocations[0].amount_allocated,
        },
      ],
    };

    await expect(createAndAllocatePayment(values)).resolves.toEqual(
      recordedPayment,
    );
    expect(post).toHaveBeenCalledWith(
      "payments/record-and-allocate/",
      values,
    );
  });

  it("updates a schedule without attempting to reassign its lease", async () => {
    patch.mockResolvedValue({
      data: { ...schedule, is_active: false },
    });

    await expect(
      updateRentSchedule(schedule.id, {
        due_day: 15,
        frequency: "MONTHLY",
        is_active: false,
      }),
    ).resolves.toMatchObject({ id: schedule.id, is_active: false });
    expect(patch).toHaveBeenCalledWith(
      `rent-schedules/${schedule.id}/`,
      { due_day: 15, frequency: "MONTHLY", is_active: false },
    );
  });

  it("rejects a response outside the backend due-day range", async () => {
    get.mockResolvedValue({
      data: {
        count: 1,
        results: [{ ...schedule, due_day: 32 }],
      },
    });

    await expect(fetchRentSchedules()).rejects.toThrow();
  });
});
