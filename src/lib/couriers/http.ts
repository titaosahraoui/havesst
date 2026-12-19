import { CourierError, ShipmentRejected } from "./types";

const TIMEOUT_MS = 20_000;

// The courier's own explanation, from the usual places APIs put it.
export function courierMessage(body: unknown, fallback: string): string {
  if (typeof body === "string") return body.trim().slice(0, 300) || fallback;
  if (body && typeof body === "object") {
    const o = body as Record<string, unknown>;
    for (const k of ["message", "error", "detail", "title", "msg", "MessageRetour"]) {
      const v = o[k];
      if (typeof v === "string" && v.trim()) return v.trim().slice(0, 300);
    }
    if (o.errors) return JSON.stringify(o.errors).slice(0, 300);
  }
  return fallback;
}

type RequestOptions = { method?: string; headers?: Record<string, string>; body?: unknown; query?: Record<string, string | number | undefined> };

// fetch with a timeout, JSON in/out and readable errors. `name` goes into messages.
export async function requestJson<T = unknown>(name: string, url: string, opts: RequestOptions = {}): Promise<T> {
  const res = await rawRequest(name, url, opts);
  const text = await res.text();
  let body: unknown = text;
  try {
    body = text ? JSON.parse(text) : null;
  } catch {
    /* keep text */
  }
  if (!res.ok) throw httpError(name, res.status, body);
  return body as T;
}

export async function rawRequest(name: string, url: string, opts: RequestOptions = {}): Promise<Response> {
  const u = new URL(url);
  for (const [k, v] of Object.entries(opts.query ?? {})) if (v !== undefined) u.searchParams.set(k, String(v));
  const headers: Record<string, string> = { Accept: "application/json", ...opts.headers };
  if (opts.body !== undefined) headers["Content-Type"] = "application/json";
  try {
    return await fetch(u, {
      method: opts.method ?? (opts.body !== undefined ? "POST" : "GET"),
      headers,
      body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
      signal: AbortSignal.timeout(TIMEOUT_MS),
      cache: "no-store",
    });
  } catch (e) {
    const timedOut = e instanceof Error && (e.name === "TimeoutError" || e.name === "AbortError");
    throw new CourierError(timedOut ? `${name} didn't answer in time.` : `Couldn't reach ${name}. Check the connection.`);
  }
}

export function httpError(name: string, status: number, body: unknown) {
  if (status === 401 || status === 403) return new ShipmentRejected(`${name} refused the API keys. Check them in the environment settings.`);
  if (status === 429) return new CourierError(`${name} is rate-limiting requests. Wait a minute and try again.`);
  return new (status === 400 || status === 422 ? ShipmentRejected : CourierError)(`${name}: ${courierMessage(body, `error ${status}`)}`);
}

export const env = (name: string) => process.env[name]?.trim() || "";

// Cuts text to the courier's field limit.
export const clip = (s: string, max: number) => (s.length <= max ? s : `${s.slice(0, max - 1)}…`);
