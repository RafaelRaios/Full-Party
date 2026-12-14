import createClient from "openapi-fetch";
import { createMockFetch } from "../demo/mockFetch";
import { isDemo } from "../demo/mode";
import type { paths } from "./schema";

// Same-origin by default: the Cloudflare Worker (prod) and the Vite proxy (dev)
// forward /api/* to the Go API. Resolved against the page origin so the URL is
// always absolute (Node's fetch, used in tests, rejects relative URLs).
const base = import.meta.env.VITE_API_BASE_URL ?? "/api";

// Under /demo, an in-memory mock answers instead of the API (see src/demo).
const mockFetch = isDemo ? createMockFetch() : undefined;

export const api = createClient<paths>({
  baseUrl: new URL(base, window.location.origin).toString().replace(/\/$/, ""),
  // Look up fetch on every call (not once at import), so tests can stub it.
  fetch: (request) => (mockFetch ? mockFetch(request) : globalThis.fetch(request)),
});
