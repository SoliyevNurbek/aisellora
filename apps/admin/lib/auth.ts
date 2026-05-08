"use client";

const TOKEN_KEY = "sellora_token";

type TokenPayload = {
  role?: "ADMIN" | "SELLER";
  mustChangePassword?: boolean;
};

function decodeBase64Url(value: string) {
  const normalized = value.replace(/-/g, "+").replace(/_/g, "/");
  const padding = (4 - (normalized.length % 4)) % 4;
  return window.atob(`${normalized}${"=".repeat(padding)}`);
}

function decodePayload(token: string) {
  const payload = token.split(".")[1];
  return JSON.parse(decodeBase64Url(payload)) as TokenPayload;
}

function getCookieToken() {
  if (typeof document === "undefined") {
    return null;
  }

  const cookie = document.cookie
    .split("; ")
    .find((entry) => entry.startsWith(`${TOKEN_KEY}=`));

  return cookie ? decodeURIComponent(cookie.slice(TOKEN_KEY.length + 1)) : null;
}

export function getTokenPayload() {
  const token = getToken();
  if (!token) {
    return null;
  }

  try {
    return decodePayload(token);
  } catch {
    return null;
  }
}

export function getToken() {
  if (typeof window === "undefined") {
    return null;
  }

  const localToken = window.localStorage.getItem(TOKEN_KEY);
  const cookieToken = getCookieToken();

  if (cookieToken && cookieToken !== localToken) {
    window.localStorage.setItem(TOKEN_KEY, cookieToken);
    return cookieToken;
  }

  if (!cookieToken && localToken) {
    document.cookie = `${TOKEN_KEY}=${encodeURIComponent(localToken)}; path=/; max-age=604800; samesite=lax`;
  }

  return localToken;
}

export function setToken(token: string) {
  window.localStorage.setItem(TOKEN_KEY, token);
  document.cookie = `${TOKEN_KEY}=${encodeURIComponent(token)}; path=/; max-age=604800; samesite=lax`;
}

export function clearToken() {
  window.localStorage.removeItem(TOKEN_KEY);
  document.cookie = `${TOKEN_KEY}=; path=/; max-age=0; samesite=lax`;
}
