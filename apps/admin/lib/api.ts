export const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:4000/api";

function handleUnauthorized() {
  if (typeof window === "undefined") {
    return;
  }

  window.localStorage.removeItem("sellora_token");
  document.cookie = "sellora_token=; path=/; max-age=0; samesite=lax";
}

export async function apiFetch<T>(
  path: string,
  init: RequestInit = {},
  token?: string,
): Promise<T> {
  let response: Response;

  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      ...init,
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(init.headers || {}),
      },
      cache: "no-store",
    });
  } catch {
    throw new Error("Backend bilan aloqa qilib bo'lmadi. Server ishlayotganini tekshirib, sahifani yangilang.");
  }

  if (!response.ok) {
    const errorBody = await response.json().catch(() => ({ message: "Request failed" }));

     if (response.status === 401) {
      handleUnauthorized();
      throw new Error("Session expired. Please log in again.");
    }

    throw new Error(errorBody.message || "Request failed");
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return response.json() as Promise<T>;
}
