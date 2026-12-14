import type { components } from "../api/schema";
import { cities, makeEvent, seed, signupQuestions } from "./data";

type S = components["schemas"];

/**
 * An in-memory stand-in for the Go API, used by the demo. It answers the same
 * paths with the same shapes (typed by schema.d.ts), keeps changes while the
 * tab is open and starts over on reload. Nothing reaches the server.
 */
export function createMockFetch(options: { delayMs?: number; now?: Date } = {}) {
  const { delayMs = 250, now = new Date() } = options;
  const db = seed(now);
  let nextId = 1;
  const newId = () => `d3a0f000-0000-4000-8000-${String(nextId++).padStart(12, "0")}`;

  const json = (status: number, body: unknown) =>
    new Response(JSON.stringify(body), {
      status,
      headers: { "Content-Type": "application/json" },
    });
  const invalid = (errors: S["FieldError"][]) =>
    json(422, { code: "invalid_fields", message: "invalid fields", errors });
  const problem = (status: number, code: string) => json(status, { code, message: code });

  async function handle(request: Request): Promise<Response> {
    const path = new URL(request.url).pathname.replace(/^\/api/, "");
    const method = request.method;

    if (method === "GET" && path === "/healthz") {
      return json(200, { status: "ok", app: "Roll Party (demo)", database: "up" });
    }
    if (method === "GET" && path === "/cities") {
      return json(200, {
        cities: cities.map(({ slug, name, timezone, status }) => ({
          slug,
          name,
          timezone,
          status,
        })),
      });
    }
    if (method === "GET" && path.startsWith("/profile-questions/")) {
      const stage = path.split("/")[2];
      return json(200, { questions: stage === "signup" ? signupQuestions : [] });
    }
    if (method === "POST" && path === "/signup") {
      const body = (await request.json()) as S["SignupRequest"];
      const city = cities.find((c) => c.slug === body.citySlug);
      if (!city) return invalid([{ field: "citySlug", code: "invalid" }]);
      if (!body.acceptTerms) return invalid([{ field: "acceptTerms", code: "must_accept" }]);
      const taken = db.signups.some(
        (s) => (body.email && s.email === body.email) || (body.phone && s.phone === body.phone),
      );
      if (taken) return problem(409, "contact_taken");
      const id = newId();
      db.signups.push({
        id,
        firstName: body.firstName,
        email: body.email,
        phone: body.phone,
        citySlug: city.slug,
        cityName: city.name,
        age: ageOn(body.birthDate, now),
        createdAt: new Date().toISOString(),
        availability: body.availability,
        answers: body.answers,
        acquisitionChannel: body.acquisitionChannel,
      });
      return json(201, { id, cityStatus: city.status });
    }

    if (path.startsWith("/admin/")) {
      // Any token opens the demo admin; the real one checks ADMIN_TOKEN.
      if (!request.headers.get("Authorization")?.replace(/^Bearer\s*/, "")) {
        return problem(401, "unauthorized");
      }
      return admin(method, path, request);
    }

    return problem(404, "not_found");
  }

  async function admin(method: string, path: string, request: Request): Promise<Response> {
    const newest = <T>(list: T[]) => [...list].reverse();

    if (method === "GET" && path === "/admin/signups") {
      return json(200, { signups: newest(db.signups) });
    }
    if (method === "GET" && path === "/admin/venues") return json(200, { venues: db.venues });
    if (method === "GET" && path === "/admin/series") return json(200, { series: db.series });
    if (method === "GET" && path === "/admin/events") {
      return json(200, {
        events: [...db.events].sort((a, b) => b.startsAt.localeCompare(a.startsAt)),
      });
    }

    if (method === "POST" && path === "/admin/venues") {
      const body = (await request.json()) as S["VenueInput"];
      const city = cities.find((c) => c.slug === body.citySlug);
      if (!city) return invalid([{ field: "citySlug", code: "invalid" }]);
      if (!body.name?.trim()) return invalid([{ field: "name", code: "required" }]);
      const venue: S["Venue"] = { ...body, id: newId(), cityName: city.name, active: true };
      db.venues.push(venue);
      return json(201, venue);
    }

    if (method === "POST" && path === "/admin/series") {
      const body = (await request.json()) as S["SeriesInput"];
      const city = cities.find((c) => c.slug === body.citySlug);
      const venue = db.venues.find((v) => v.id === body.venueId);
      if (!city) return invalid([{ field: "citySlug", code: "invalid" }]);
      if (!venue) return invalid([{ field: "venueId", code: "invalid" }]);
      const series: S["Series"] = {
        ...body,
        id: newId(),
        cityName: city.name,
        timezone: city.timezone,
        currency: city.currency,
        venueName: venue.name,
        status: "active",
      };
      db.series.push(series);
      return json(201, series);
    }

    const match = /^\/admin\/series\/([^/]+)\/events$/.exec(path);
    if (method === "POST" && match) {
      const series = db.series.find((s) => s.id === match[1]);
      if (!series) return problem(404, "not_found");
      const body = (await request.json()) as S["EventInput"];
      const errors: S["FieldError"][] = [];
      if (new Date(`${body.date}T12:00:00Z`).getUTCDay() !== series.weekday) {
        errors.push({ field: "date", code: "wrong_weekday" });
      }
      if (body.priceCents < 0 || (body.isPilot && body.priceCents !== 0)) {
        errors.push({ field: "priceCents", code: "out_of_range" });
      }
      const event = makeEvent(series, body.date, newId(), {
        isPilot: body.isPilot,
        priceCents: body.priceCents,
        status: "open",
        bookings: 0,
      });
      if (new Date(event.startsAt) < new Date()) errors.push({ field: "date", code: "in_past" });
      if (errors.length) return invalid(errors);
      if (db.events.some((e) => e.seriesId === series.id && e.startsAt === event.startsAt)) {
        return problem(409, "conflict");
      }
      db.events.push(event);
      return json(201, event);
    }

    return problem(404, "not_found");
  }

  return async (request: Request): Promise<Response> => {
    if (delayMs > 0) await new Promise((resolve) => setTimeout(resolve, delayMs));
    return handle(request);
  };
}

function ageOn(birthDate: string, now: Date): number | undefined {
  const birth = new Date(`${birthDate}T00:00:00Z`);
  if (Number.isNaN(birth.getTime())) return undefined;
  let age = now.getUTCFullYear() - birth.getUTCFullYear();
  const beforeBirthday =
    now.getUTCMonth() < birth.getUTCMonth() ||
    (now.getUTCMonth() === birth.getUTCMonth() && now.getUTCDate() < birth.getUTCDate());
  if (beforeBirthday) age--;
  return age;
}
