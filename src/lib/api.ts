const API_URL = process.env.NEXT_PUBLIC_API_URL || "https://api.pulsevian.com/api/v1";

const AUTH_EVENT = "admin-auth-changed";

function notifyAuthChanged() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(AUTH_EVENT));
  }
}

export function subscribeAuth(callback: () => void) {
  if (typeof window === "undefined") return () => {};
  window.addEventListener(AUTH_EVENT, callback);
  return () => window.removeEventListener(AUTH_EVENT, callback);
}

export function removeToken() {
  if (typeof window !== "undefined") {
    localStorage.removeItem("admin_token");
    notifyAuthChanged();
  }
}

export async function api<T>(path: string, options: RequestInit = {}, token?: string): Promise<T> {
  const isFormData = options.body instanceof FormData;
  let res: Response;

  try {
    res = await fetch(`${API_URL}${path}`, {
      ...options,
      headers: {
        Accept: "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(isFormData ? {} : { "Content-Type": "application/json" }),
        ...options.headers,
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Network error";
    throw new Error(`Unable to reach API at ${API_URL}: ${message}`);
  }

  if (!res.ok) {
    if (res.status === 401 && token) {
      removeToken();
    }

    let errorMessage = `API ${res.status}`;
    try {
      const errorBody = await res.json();
      if (errorBody?.message) {
        errorMessage = errorBody.message;
      }
    } catch {
      // ignore invalid JSON
    }

    throw new Error(errorMessage);
  }

  return res.json();
}

export function saveToken(token: string) {
  if (typeof window !== "undefined") {
    localStorage.setItem("admin_token", token);
    notifyAuthChanged();
  }
}

export function getToken() {
  if (typeof window === "undefined") return null;
  return localStorage.getItem("admin_token");
}
