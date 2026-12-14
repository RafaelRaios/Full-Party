// Forwards /api/* to the API (Render today, Cloud Run later) so the front end
// and the API share one address: the SameSite=Lax session cookie then works.

const hopByHop = new Set([
  "connection",
  "keep-alive",
  "proxy-authenticate",
  "proxy-authorization",
  "te",
  "trailers",
  "transfer-encoding",
  "upgrade",
]);

export function isApiPath(pathname: string): boolean {
  return pathname === "/api" || pathname.startsWith("/api/");
}

export async function proxyToApi(
  request: Request,
  apiOrigin: string | undefined,
  fetchFn: typeof fetch = fetch,
): Promise<Response> {
  if (!apiOrigin) {
    return new Response("API_ORIGIN is not set", { status: 500 });
  }
  const incoming = new URL(request.url);
  const suffix = incoming.pathname.replace(/^\/api/, "") || "/";
  const target = new URL(suffix + incoming.search, apiOrigin.replace(/\/$/, ""));

  const headers = new Headers();
  request.headers.forEach((value, key) => {
    if (!hopByHop.has(key.toLowerCase())) {
      headers.set(key, value);
    }
  });
  headers.set("X-Forwarded-Host", incoming.host);
  headers.set("X-Forwarded-Proto", incoming.protocol.replace(":", ""));

  const upstream = await fetchFn(target.toString(), {
    method: request.method,
    headers,
    body: ["GET", "HEAD"].includes(request.method) ? undefined : request.body,
    redirect: "manual",
  });

  const out = new Headers();
  upstream.headers.forEach((value, key) => {
    if (key.toLowerCase() === "set-cookie" || !hopByHop.has(key.toLowerCase())) {
      out.append(key, value);
    }
  });
  return new Response(upstream.body, { status: upstream.status, headers: out });
}
