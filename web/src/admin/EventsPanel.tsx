import { useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { Field, inputClass, primaryButton } from "../components/Field";
import type { MessageKey } from "../i18n/keys";
import { useCities } from "../signup/api";
import {
  formatInCity,
  formatMoney,
  useAdminEvents,
  useAdminSeries,
  useAdminVenues,
  useCreateEvent,
  useCreateSeries,
  type AdminEvent,
  upcoming,
  type Series,
} from "./api";
import { useFieldError } from "./fieldError";
import {
  AddDisclosure,
  Badge,
  Card,
  Empty,
  Loading,
  SectionTitle,
  Spots,
  type BadgeTone,
} from "./ui";
import { longWeekdayKeys, weekdayOrder } from "./weekdays";

const emptySeries = {
  citySlug: "",
  venueId: "",
  weekday: 4,
  startTime: "19:30",
  durationMinutes: 150,
  capacity: 20,
  bookingCutoffHours: 48,
};

function SeriesForm({ token, onDone }: { token: string; onDone: () => void }) {
  const { t } = useTranslation();
  const cities = useCities();
  const venues = useAdminVenues(token);
  const create = useCreateSeries(token);
  const [form, setForm] = useState(emptySeries);
  const fieldError = useFieldError(create.error);

  const cityVenues = (venues.data ?? []).filter((v) => v.citySlug === form.citySlug && v.active);

  function submit(e: FormEvent) {
    e.preventDefault();
    create.mutate(form, {
      onSuccess: () => {
        setForm(emptySeries);
        onDone();
      },
    });
  }

  const number = (key: keyof typeof emptySeries) => (e: { target: { value: string } }) =>
    setForm({ ...form, [key]: Number(e.target.value) });

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-4">
      <p className="text-sm text-muted">{t("admin.seriesHint")}</p>
      <Field id="series-city" label={t("admin.city")} error={fieldError("citySlug")}>
        <select
          id="series-city"
          className={inputClass}
          value={form.citySlug}
          onChange={(e) => setForm({ ...form, citySlug: e.target.value, venueId: "" })}
        >
          <option value="">{t("admin.cityPlaceholder")}</option>
          {cities.data?.map((c) => (
            <option key={c.slug} value={c.slug}>
              {c.name}
            </option>
          ))}
        </select>
      </Field>
      <Field
        id="series-venue"
        label={t("admin.venue")}
        error={fieldError("venueId")}
        hint={form.citySlug && cityVenues.length === 0 ? t("admin.needVenue") : undefined}
      >
        <select
          id="series-venue"
          className={inputClass}
          value={form.venueId}
          onChange={(e) => setForm({ ...form, venueId: e.target.value })}
        >
          <option value="">{t("admin.venuePlaceholder")}</option>
          {cityVenues.map((v) => (
            <option key={v.id} value={v.id}>
              {v.name}
            </option>
          ))}
        </select>
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field id="series-weekday" label={t("admin.weekdayLabel")} error={fieldError("weekday")}>
          <select
            id="series-weekday"
            className={inputClass}
            value={form.weekday}
            onChange={number("weekday")}
          >
            {weekdayOrder.map((d) => (
              <option key={d} value={d}>
                {t(longWeekdayKeys[d])}
              </option>
            ))}
          </select>
        </Field>
        <Field id="series-time" label={t("admin.startTime")} error={fieldError("startTime")}>
          <input
            id="series-time"
            type="time"
            className={inputClass}
            value={form.startTime}
            onChange={(e) => setForm({ ...form, startTime: e.target.value })}
          />
        </Field>
        <Field
          id="series-duration"
          label={t("admin.duration")}
          error={fieldError("durationMinutes")}
        >
          <input
            id="series-duration"
            type="number"
            inputMode="numeric"
            className={inputClass}
            value={form.durationMinutes}
            onChange={number("durationMinutes")}
          />
        </Field>
        <Field id="series-capacity" label={t("admin.capacity")} error={fieldError("capacity")}>
          <input
            id="series-capacity"
            type="number"
            inputMode="numeric"
            className={inputClass}
            value={form.capacity}
            onChange={number("capacity")}
          />
        </Field>
      </div>
      <Field id="series-cutoff" label={t("admin.cutoff")} error={fieldError("bookingCutoffHours")}>
        <input
          id="series-cutoff"
          type="number"
          inputMode="numeric"
          className={inputClass}
          value={form.bookingCutoffHours}
          onChange={number("bookingCutoffHours")}
        />
      </Field>
      {create.error?.kind === "conflict" && <p role="alert">{t("admin.seriesExists")}</p>}
      {create.error?.kind === "unexpected" && <p role="alert">{t("admin.genericError")}</p>}
      <button type="submit" disabled={create.isPending} className={primaryButton}>
        {create.isPending ? t("admin.saving") : t("admin.createSeries")}
      </button>
    </form>
  );
}

function ScheduleForm({
  token,
  series,
  onDone,
}: {
  token: string;
  series: Series;
  onDone: () => void;
}) {
  const { t } = useTranslation();
  const create = useCreateEvent(token);
  const [date, setDate] = useState("");
  const [pilot, setPilot] = useState(true);
  const [price, setPrice] = useState("");
  const fieldError = useFieldError(create.error);
  const id = `event-${series.id}`;
  const currency = series.currency;

  function submit(e: FormEvent) {
    e.preventDefault();
    const priceCents = pilot ? 0 : Math.round(Number(price.replace(",", ".")) * 100);
    create.mutate(
      { seriesId: series.id, body: { date, isPilot: pilot, priceCents } },
      {
        onSuccess: () => {
          setDate("");
          onDone();
        },
      },
    );
  }

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-3">
      <Field id={`${id}-date`} label={t("admin.date")} error={fieldError("date")}>
        <input
          id={`${id}-date`}
          type="date"
          className={inputClass}
          value={date}
          onChange={(e) => setDate(e.target.value)}
        />
      </Field>
      <label className="flex min-h-11 items-center gap-3 font-semibold text-ink">
        <input
          type="checkbox"
          className="size-5 accent-[var(--brand)]"
          checked={pilot}
          onChange={(e) => setPilot(e.target.checked)}
        />
        {t("admin.pilot")}
      </label>
      {!pilot && (
        <Field
          id={`${id}-price`}
          label={t("admin.price", { currency })}
          error={fieldError("priceCents")}
        >
          <input
            id={`${id}-price`}
            inputMode="decimal"
            className={inputClass}
            value={price}
            onChange={(e) => setPrice(e.target.value)}
          />
        </Field>
      )}
      {create.error?.kind === "conflict" && <p role="alert">{t("admin.eventExists")}</p>}
      {create.error?.kind === "unexpected" && <p role="alert">{t("admin.genericError")}</p>}
      <button type="submit" disabled={create.isPending} className={primaryButton}>
        {create.isPending ? t("admin.saving") : t("admin.createEvent")}
      </button>
    </form>
  );
}

const statusTone: Record<AdminEvent["status"], BadgeTone> = {
  draft: "neutral",
  open: "good",
  closed: "sun",
  matched: "warm",
  done: "neutral",
  cancelled: "bad",
};

function EventCard({ event, big = false }: { event: AdminEvent; big?: boolean }) {
  const { t, i18n } = useTranslation();
  return (
    <Card className="flex h-full flex-col gap-3">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className={`font-black text-ink capitalize ${big ? "text-2xl" : "text-lg"}`}>
            {formatInCity(event.startsAt, event.timezone, i18n.language)}
          </p>
          <p className="text-sm text-muted">
            {event.venueName} · {event.cityName}
          </p>
        </div>
        <Badge tone={statusTone[event.status]}>
          {t(`admin.eventStatus.${event.status}` satisfies MessageKey)}
        </Badge>
      </div>
      <div className="flex flex-wrap gap-1.5">
        <Badge tone="sun">
          {event.isPilot || event.priceCents === 0
            ? t("admin.free")
            : formatMoney(event.priceCents, event.currency, i18n.language)}
        </Badge>
        {event.isPilot && <Badge tone="warm">{t("admin.pilotBadge")}</Badge>}
      </div>
      <Spots
        bookings={event.bookings}
        capacity={event.capacity}
        label={t("admin.spots", { bookings: event.bookings, capacity: event.capacity })}
      />
      {event.status === "open" && (
        <p className="text-xs text-muted">
          {t("admin.bookingCloses", {
            date: formatInCity(event.bookingClosesAt, event.timezone, i18n.language),
          })}
        </p>
      )}
    </Card>
  );
}

export function EventsPanel({ token }: { token: string }) {
  const { t } = useTranslation();
  const series = useAdminSeries(token);
  const events = useAdminEvents(token);
  const [now] = useState(() => Date.now());

  const next = events.data ? upcoming(events.data, now) : [];
  const nextIds = new Set(next.map((e) => e.id));
  const past = (events.data ?? []).filter((e) => !nextIds.has(e.id));

  return (
    <section className="flex flex-col gap-8">
      <div className="flex flex-col gap-3">
        <SectionTitle>{t("admin.eventsTitle")}</SectionTitle>
        {events.isPending && <Loading>{t("admin.loading")}</Loading>}
        {events.isError && <p role="alert">{t("admin.loadError")}</p>}
        {events.data && next.length === 0 && <Empty>{t("admin.noEvents")}</Empty>}
        <ul className="grid gap-3 sm:grid-cols-2">
          {next.map((e, i) => (
            <li key={e.id}>
              <EventCard event={e} big={i === 0} />
            </li>
          ))}
        </ul>
        {past.length > 0 && (
          <details className="group">
            <summary className="cursor-pointer list-none py-2 font-bold text-muted [&::-webkit-details-marker]:hidden">
              <span className="inline-block transition-transform group-open:rotate-90">▸</span>{" "}
              {t("admin.pastEvents", { count: past.length })}
            </summary>
            <ul className="mt-2 grid gap-3 sm:grid-cols-2">
              {past.map((e) => (
                <li key={e.id}>
                  <EventCard event={e} />
                </li>
              ))}
            </ul>
          </details>
        )}
      </div>

      <div className="flex flex-col gap-3">
        <SectionTitle>{t("admin.seriesTitle")}</SectionTitle>
        {series.isPending && <Loading>{t("admin.loading")}</Loading>}
        {series.isError && <p role="alert">{t("admin.loadError")}</p>}
        {series.data?.length === 0 && <Empty>{t("admin.noSeries")}</Empty>}
        {series.data?.map((s) => (
          <Card key={s.id} className="flex flex-col gap-3">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="text-lg font-extrabold text-ink">{s.cityName}</h3>
                <p className="text-muted">
                  {t("admin.seriesLine", {
                    weekday: t(longWeekdayKeys[s.weekday]),
                    time: s.startTime,
                    venue: s.venueName,
                    capacity: s.capacity,
                  })}
                </p>
              </div>
              <Badge tone={s.status === "active" ? "good" : "neutral"}>
                {s.status === "active" ? t("admin.active") : t("admin.inactive")}
              </Badge>
            </div>
            {s.status === "active" && (
              <AddDisclosure label={t("admin.createEvent")} closeLabel={t("admin.cancel")}>
                {(close) => <ScheduleForm token={token} series={s} onDone={close} />}
              </AddDisclosure>
            )}
          </Card>
        ))}
        <AddDisclosure label={t("admin.createSeries")} closeLabel={t("admin.cancel")}>
          {(close) => <SeriesForm token={token} onDone={close} />}
        </AddDisclosure>
      </div>
    </section>
  );
}
