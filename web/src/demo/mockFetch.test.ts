import { expect, test } from "vitest";
import { isDemoPath } from "./mode";
import { createMockFetch } from "./mockFetch";
import { weekdayDate } from "./data";

const now = new Date("2026-12-14T15:00:00Z"); // a Monday
const base = "http://localhost/api";

function call(fetch: ReturnType<typeof createMockFetch>, path: string, init?: RequestInit) {
  return fetch(new Request(`${base}${path}`, init));
}

const admin = { Authorization: "Bearer anything", "Content-Type": "application/json" };

test("only /demo and its subpaths are demo paths", () => {
  expect(isDemoPath("/demo")).toBe(true);
  expect(isDemoPath("/demo/admin")).toBe(true);
  expect(isDemoPath("/")).toBe(false);
  expect(isDemoPath("/demonstration")).toBe(false);
});

test("serves the launch cities and the six signup questions", async () => {
  const fetch = createMockFetch({ delayMs: 0, now });
  const cities = await (await call(fetch, "/cities")).json();
  expect(cities.cities.map((c: { slug: string }) => c.slug)).toEqual([
    "sao-paulo",
    "belo-horizonte",
    "rio-de-janeiro",
  ]);
  const questions = await (await call(fetch, "/profile-questions/signup")).json();
  expect(questions.questions).toHaveLength(6);
});

test("a signup shows up in the admin list, and its contact cannot sign up again", async () => {
  const fetch = createMockFetch({ delayMs: 0, now });
  const body = JSON.stringify({
    firstName: "Zoe",
    email: "zoe@exemplo.com",
    citySlug: "belo-horizonte",
    birthDate: "2000-01-31",
    availability: [{ weekday: 4, timeBand: "evening_early" }],
    answers: [],
    locale: "pt-BR",
    acceptTerms: true,
  });
  const init = { method: "POST", body, headers: { "Content-Type": "application/json" } };

  const created = await call(fetch, "/signup", init);
  expect(created.status).toBe(201);
  expect((await created.json()).cityStatus).toBe("planned");
  expect((await call(fetch, "/signup", init)).status).toBe(409);

  const list = await (await call(fetch, "/admin/signups", { headers: admin })).json();
  expect(list.signups[0]).toMatchObject({ firstName: "Zoe", age: 26 });
});

test("admin calls need a token", async () => {
  const fetch = createMockFetch({ delayMs: 0, now });
  expect((await call(fetch, "/admin/venues")).status).toBe(401);
  expect((await call(fetch, "/admin/venues", { headers: admin })).status).toBe(200);
});

test("an event must fall on the series weekday", async () => {
  const fetch = createMockFetch({ delayMs: 0, now: new Date() });
  const series = (await (await call(fetch, "/admin/series", { headers: admin })).json()).series[0];
  const post = (date: string) =>
    call(fetch, `/admin/series/${series.id}/events`, {
      method: "POST",
      headers: admin,
      body: JSON.stringify({ date, isPilot: false, priceCents: 2990 }),
    });

  const wrong = await post(weekdayDate((series.weekday + 1) % 7, 3));
  expect(wrong.status).toBe(422);
  expect((await wrong.json()).errors).toContainEqual({ field: "date", code: "wrong_weekday" });

  const ok = await post(weekdayDate(series.weekday, 3));
  expect(ok.status).toBe(201);
});
