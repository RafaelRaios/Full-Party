// @vitest-environment node
import { describe, expect, it, vi } from "vitest";
import { isApiPath, proxyToApi } from "./proxy";

const upstream = () =>
  vi.fn<typeof fetch>(async () => {
    const headers = new Headers({ "content-type": "application/json" });
    headers.append("set-cookie", "a=1; HttpOnly");
    headers.append("set-cookie", "b=2; HttpOnly");
    return new Response('{"ok":true}', { status: 201, headers });
  });

describe("isApiPath", () => {
  it("matches only /api and below", () => {
    expect(isApiPath("/api")).toBe(true);
    expect(isApiPath("/api/signup")).toBe(true);
    expect(isApiPath("/apiary")).toBe(false);
    expect(isApiPath("/cadastro")).toBe(false);
  });
});

describe("proxyToApi", () => {
  it("fails clearly without API_ORIGIN", async () => {
    const res = await proxyToApi(new Request("https://site.dev/api/healthz"), undefined);
    expect(res.status).toBe(500);
  });

  it("strips /api, keeps the query and forwards the original host", async () => {
    const fetchFn = upstream();
    await proxyToApi(
      new Request("https://site.dev/api/admin/events?x=1"),
      "https://api.example.com/",
      fetchFn,
    );
    const [url, init] = fetchFn.mock.calls[0];
    expect(url).toBe("https://api.example.com/admin/events?x=1");
    const headers = new Headers(init?.headers);
    expect(headers.get("x-forwarded-host")).toBe("site.dev");
    expect(headers.get("x-forwarded-proto")).toBe("https");
    expect(init?.redirect).toBe("manual");
  });

  it("forwards method, body and Origin, and returns every Set-Cookie", async () => {
    const fetchFn = upstream();
    const res = await proxyToApi(
      new Request("https://site.dev/api/signup", {
        method: "POST",
        headers: { origin: "https://site.dev", "content-type": "application/json" },
        body: '{"name":"Ana"}',
      }),
      "https://api.example.com",
      fetchFn,
    );
    const [, init] = fetchFn.mock.calls[0];
    expect(init?.method).toBe("POST");
    expect(new Headers(init?.headers).get("origin")).toBe("https://site.dev");
    expect(await new Response(init?.body).text()).toBe('{"name":"Ana"}');
    expect(res.status).toBe(201);
    expect(res.headers.getSetCookie()).toEqual(["a=1; HttpOnly", "b=2; HttpOnly"]);
  });
});
