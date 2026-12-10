interface Env {
  API_ORIGIN: string;
}

interface PagesContext {
  request: Request;
  env: Env;
}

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

export async function onRequest(context: PagesContext): Promise<Response> {
  const origin = context.env.API_ORIGIN;
  if (!origin) {
    return new Response("API_ORIGIN is not set", { status: 500 });
  }
  const incoming = new URL(context.request.url);
  const suffix = incoming.pathname.replace(/^\/api/, "") || "/";
  const target = new URL(suffix + incoming.search, origin.replace(/\/$/, ""));

  const headers = new Headers();
  context.request.headers.forEach((value, key) => {
    if (!hopByHop.has(key.toLowerCase())) {
      headers.set(key, value);
    }
  });
  headers.set("X-Forwarded-Host", incoming.host);
  headers.set("X-Forwarded-Proto", incoming.protocol.replace(":", ""));

  const upstream = await fetch(target.toString(), {
    method: context.request.method,
    headers,
    body: ["GET", "HEAD"].includes(context.request.method) ? undefined : context.request.body,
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
