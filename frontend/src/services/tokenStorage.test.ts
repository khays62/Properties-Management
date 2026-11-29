import { describe, expect, it } from "vitest";

import { isAccessTokenExpiring } from "./tokenStorage";

function tokenWithExpiry(expiration: number): string {
  const payload = btoa(JSON.stringify({ exp: expiration }))
    .replace(/=/g, "")
    .replace(/\+/g, "-")
    .replace(/\//g, "_");
  return `header.${payload}.signature`;
}

describe("isAccessTokenExpiring", () => {
  const now = 1_800_000_000_000;

  it("flags expired and near-expiry tokens for refresh", () => {
    expect(isAccessTokenExpiring(tokenWithExpiry(now / 1000 - 1), now)).toBe(
      true,
    );
    expect(
      isAccessTokenExpiring(tokenWithExpiry(now / 1000 + 20), now),
    ).toBe(true);
  });

  it("keeps a token that remains valid beyond the refresh buffer", () => {
    expect(
      isAccessTokenExpiring(tokenWithExpiry(now / 1000 + 60), now),
    ).toBe(false);
  });

  it("treats malformed or missing expiry claims as needing refresh", () => {
    expect(isAccessTokenExpiring("not-a-jwt", now)).toBe(true);
    const payload = btoa(JSON.stringify({ sub: "user-id" }))
      .replace(/=/g, "")
      .replace(/\+/g, "-")
      .replace(/\//g, "_");
    expect(isAccessTokenExpiring(`header.${payload}.signature`, now)).toBe(
      true,
    );
  });
});
