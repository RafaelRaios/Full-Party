import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "../api/client";
import type { components } from "../api/schema";
import { isDemo } from "../demo/mode";

type Schemas = components["schemas"];
export type SignupSummary = Schemas["SignupSummary"];
export type Venue = Schemas["Venue"];
export type VenueInput = Schemas["VenueInput"];
export type VenueKind = Schemas["VenueKind"];
export type Series = Schemas["Series"];
export type SeriesInput = Schemas["SeriesInput"];
export type AdminEvent = Schemas["Event"];
export type EventInput = Schemas["EventInput"];
type FieldError = Schemas["FieldError"];

export const venueKinds: VenueKind[] = [
  "board_game_bar",
  "bar",
  "cafe",
  "restaurant",
  "park",
  "gym",
  "studio",
  "other",
];

// The token lives only while the tab is open (sessionStorage), never in the bundle.
const storageKey = "admin-token";

export function readToken(): string {
  // The demo admin opens without a token; the mock accepts any.
  if (isDemo) return sessionStorage.getItem(storageKey) ?? "demo";
  return sessionStorage.getItem(storageKey) ?? "";
}

export function saveToken(token: string) {
  sessionStorage.setItem(storageKey, token);
}

export function clearToken() {
  sessionStorage.removeItem(storageKey);
}

export class AdminError extends Error {
  readonly kind: "unauthorized" | "invalid" | "conflict" | "not_found" | "unexpected";
  readonly fieldErrors: FieldError[];

  constructor(kind: AdminError["kind"], fieldErrors: FieldError[] = []) {
    super(kind);
    this.kind = kind;
    this.fieldErrors = fieldErrors;
  }
}

function auth(token: string) {
  return { Authorization: `Bearer ${token}` };
}

/** Turns a non-2xx answer into an AdminError. */
function fail(response: Response, error: unknown): never {
  if (response.status === 401) throw new AdminError("unauthorized");
  if (response.status === 404) throw new AdminError("not_found");
  if (response.status === 409) throw new AdminError("conflict");
  if (response.status === 422 && error && typeof error === "object" && "errors" in error) {
    throw new AdminError("invalid", (error as { errors: FieldError[] }).errors);
  }
  throw new AdminError("unexpected");
}

const retry = (count: number, err: Error) =>
  !(err instanceof AdminError && err.kind === "unauthorized") && count < 2;

export function useAdminSignups(token: string) {
  return useQuery({
    queryKey: ["admin", "signups", token],
    retry,
    queryFn: async () => {
      const { data, error, response } = await api.GET("/admin/signups", { headers: auth(token) });
      if (!data) fail(response, error);
      return data.signups;
    },
  });
}

export function useAdminVenues(token: string) {
  return useQuery({
    queryKey: ["admin", "venues", token],
    retry,
    queryFn: async () => {
      const { data, error, response } = await api.GET("/admin/venues", { headers: auth(token) });
      if (!data) fail(response, error);
      return data.venues;
    },
  });
}

export function useAdminSeries(token: string) {
  return useQuery({
    queryKey: ["admin", "series", token],
    retry,
    queryFn: async () => {
      const { data, error, response } = await api.GET("/admin/series", { headers: auth(token) });
      if (!data) fail(response, error);
      return data.series;
    },
  });
}

export function useAdminEvents(token: string) {
  return useQuery({
    queryKey: ["admin", "events", token],
    retry,
    queryFn: async () => {
      const { data, error, response } = await api.GET("/admin/events", { headers: auth(token) });
      if (!data) fail(response, error);
      return data.events;
    },
  });
}

export function useCreateVenue(token: string) {
  const client = useQueryClient();
  return useMutation<Venue, AdminError, VenueInput>({
    mutationFn: async (body) => {
      const { data, error, response } = await api.POST("/admin/venues", {
        body,
        headers: auth(token),
      });
      if (!data) fail(response, error);
      return data;
    },
    onSuccess: () => client.invalidateQueries({ queryKey: ["admin", "venues"] }),
  });
}

export function useCreateSeries(token: string) {
  const client = useQueryClient();
  return useMutation<Series, AdminError, SeriesInput>({
    mutationFn: async (body) => {
      const { data, error, response } = await api.POST("/admin/series", {
        body,
        headers: auth(token),
      });
      if (!data) fail(response, error);
      return data;
    },
    onSuccess: () => client.invalidateQueries({ queryKey: ["admin", "series"] }),
  });
}

export function useCreateEvent(token: string) {
  const client = useQueryClient();
  return useMutation<AdminEvent, AdminError, { seriesId: string; body: EventInput }>({
    mutationFn: async ({ seriesId, body }) => {
      const { data, error, response } = await api.POST("/admin/series/{seriesId}/events", {
        params: { path: { seriesId } },
        body,
        headers: auth(token),
      });
      if (!data) fail(response, error);
      return data;
    },
    onSuccess: () => client.invalidateQueries({ queryKey: ["admin", "events"] }),
  });
}

/** Formats an instant in the city's own time zone, such as "qui., 17/12, 19:30". */
export function formatInCity(iso: string, timezone: string, language: string): string {
  return new Intl.DateTimeFormat(language, {
    timeZone: timezone,
    weekday: "short",
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(iso));
}

/** Formats cents in the city currency, such as "R$ 14,90". */
export function formatMoney(cents: number, currency: string, language: string): string {
  return new Intl.NumberFormat(language, { style: "currency", currency }).format(cents / 100);
}

/** Events still ahead, soonest first. */
export function upcoming(events: AdminEvent[], now = Date.now()): AdminEvent[] {
  return events
    .filter((e) => new Date(e.startsAt).getTime() >= now && e.status !== "cancelled")
    .sort((a, b) => a.startsAt.localeCompare(b.startsAt));
}
