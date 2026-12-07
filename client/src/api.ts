// Dev / preview run the screen on port 4000 and the API on 4001.
// The desktop app serves both from one address, so there the API is simply "/api".
const API_BASE = window.location.port === "4000" ? "http://localhost:4001/api" : "/api";

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  let res: Response;

  try {
    res = await fetch(API_BASE + path, { ...init, headers });
  } catch {
    throw new Error("Local POS API is not running on port 4001.");
  }

  if (!res.ok) {
    const body = await res.json().catch(() => null) as { error?: string } | null;
    throw new Error(body?.error || res.statusText);
  }

  return res.json() as Promise<T>;
}

export const api = {
  get<T>(path: string) {
    return request<T>(path);
  },
  post<T>(path: string, body?: unknown) {
    return request<T>(path, {
      method: "POST",
      body: body === undefined ? undefined : JSON.stringify(body)
    });
  },
  put<T>(path: string, body?: unknown) {
    return request<T>(path, {
      method: "PUT",
      body: body === undefined ? undefined : JSON.stringify(body)
    });
  }
};
