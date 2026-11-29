import type { InternalAxiosRequestConfig } from "axios";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => {
  const state: { requestHandler: unknown } = { requestHandler: undefined };
  return {
    state,
    requestUse: vi.fn((handler: unknown) => {
      state.requestHandler = handler;
    }),
    responseUse: vi.fn(),
    post: vi.fn(),
    getAccessToken: vi.fn(),
    getRefreshToken: vi.fn(),
    setTokens: vi.fn(),
    clearTokens: vi.fn(),
    isAccessTokenExpiring: vi.fn(),
  };
});

vi.mock("axios", () => ({
  default: {
    create: vi.fn(() => ({
      interceptors: {
        request: { use: mocks.requestUse },
        response: { use: mocks.responseUse },
      },
    })),
    post: mocks.post,
  },
}));

vi.mock("./tokenStorage", () => ({
  isAccessTokenExpiring: mocks.isAccessTokenExpiring,
  tokenStorage: {
    getAccessToken: mocks.getAccessToken,
    getRefreshToken: mocks.getRefreshToken,
    setTokens: mocks.setTokens,
    clearTokens: mocks.clearTokens,
  },
}));

import "./api";

beforeEach(() => {
  mocks.post.mockReset();
  mocks.setTokens.mockClear();
  mocks.getAccessToken.mockReturnValue("expired-access-token");
  mocks.getRefreshToken.mockReturnValue("valid-refresh-token");
  mocks.isAccessTokenExpiring.mockReturnValue(true);
  mocks.post.mockResolvedValue({
    data: { access: "fresh-access-token" },
  });
});

describe("API authentication request interceptor", () => {
  it("refreshes an expiring access token before sending protected requests", async () => {
    const handler = mocks.state.requestHandler as (
      config: InternalAxiosRequestConfig,
    ) => Promise<InternalAxiosRequestConfig>;
    const setAuthorization = vi.fn();
    const config = {
      url: "properties/",
      headers: { set: setAuthorization },
    } as unknown as InternalAxiosRequestConfig;

    await handler(config);

    expect(mocks.post).toHaveBeenCalledWith(
      "/api/v1/auth/token/refresh/",
      { refresh: "valid-refresh-token" },
      { timeout: 15_000 },
    );
    expect(mocks.setTokens).toHaveBeenCalledWith({
      access: "fresh-access-token",
      refresh: "valid-refresh-token",
    });
    expect(setAuthorization).toHaveBeenCalledWith(
      "Authorization",
      "Bearer fresh-access-token",
    );
  });
});
