import type { AuthTokens } from "../types/auth";

const ACCESS_TOKEN_KEY = "omniproperties.accessToken";
const REFRESH_TOKEN_KEY = "omniproperties.refreshToken";

export function isAccessTokenExpiring(
  token: string,
  now = Date.now(),
  refreshBufferMs = 30_000,
): boolean {
  const payload = token.split(".")[1];
  if (!payload) return true;

  try {
    const base64 = payload.replace(/-/g, "+").replace(/_/g, "/");
    const binary = atob(base64.padEnd(Math.ceil(base64.length / 4) * 4, "="));
    const bytes = Uint8Array.from(binary, (character) =>
      character.charCodeAt(0),
    );
    const claims: unknown = JSON.parse(new TextDecoder().decode(bytes));
    if (
      typeof claims !== "object" ||
      claims === null ||
      !("exp" in claims) ||
      typeof claims.exp !== "number" ||
      !Number.isFinite(claims.exp)
    ) {
      return true;
    }

    return claims.exp * 1000 <= now + refreshBufferMs;
  } catch {
    return true;
  }
}

function getStorage(): Storage {
  if (typeof window === "undefined") {
    throw new Error("Token storage is only available in a browser.");
  }

  return window.localStorage;
}

export const tokenStorage = {
  getAccessToken(): string | null {
    return getStorage().getItem(ACCESS_TOKEN_KEY);
  },

  getRefreshToken(): string | null {
    return getStorage().getItem(REFRESH_TOKEN_KEY);
  },

  setTokens(tokens: AuthTokens): void {
    if (!tokens.access || !tokens.refresh) {
      throw new Error("Both access and refresh tokens are required.");
    }

    const storage = getStorage();
    storage.setItem(ACCESS_TOKEN_KEY, tokens.access);
    storage.setItem(REFRESH_TOKEN_KEY, tokens.refresh);
  },

  clearTokens(): void {
    const storage = getStorage();
    storage.removeItem(ACCESS_TOKEN_KEY);
    storage.removeItem(REFRESH_TOKEN_KEY);
  },
};
