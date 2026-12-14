import { useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { Field, inputClass } from "../components/Field";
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
  type Series,
} from "./api";
import { useFieldError } from "./fieldError";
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

function SeriesForm({ token }: { token: string }) {
  const { t } = useTranslation();
  const cities = useCities();
  const venues = useAdminVenues(token);
  const create = useCreateSeries(token);
  const [form, setForm] = useState(emptySeries);
  const fieldError = useFieldError(create.error);

  const cityVenues = (venues.data ?? []).filter((v) => v.citySlug === form.citySlug && v.active);

  function submit(e: FormEvent) {
    e.preventDefault();
    create.mutate(form, { onSuccess: () => setForm(emptySeries) });
  }

  const number = (key: keyof typeof emptySeries) => (e: { target: { value: string } }) =>
    setForm({ ...form, [key]: Number(e.target.value) });

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-4">
      <div>
        <h2 className="text-lg font-semibold text-white">{t("admin.seriesTitle")}</h2>
        <p className="text-sm text-slate-400">{t("admin.seriesHint")}</p>
      </div>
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
      <button
        type="submit"
        disabled={create.isPending}
        className="rounded-xl bg-amber-400 px-4 py-3 font-semibold text-slate-900 disabled:opacity-60"
      >
        {create.isPending ? t("admin.saving") : t("admin.createSeries")}
      </button>
    </form>
  );
}

function ScheduleForm({ token, series }: { token: string; series: Series }) {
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
      { onSuccess: () => setDate("") },
    );
  }

  return (
    <form onSubmit={submit} noValidate className="mt-3 flex flex-col gap-3">
      <Field id={`${id}-date`} label={t("admin.date")} error={fieldError("date")}>
        <input
          id={`${id}-date`}
          type="date"
          className={inputClass}
          value={date}
          onChange={(e) => setDate(e.target.value)}
        />
      </Field>
      <label className="flex items-center gap-2 text-sm text-slate-200">
        <input type="checkbox" checked={pilot} onChange={(e) => setPilot(e.target.checked)} />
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
      <button
        type="submit"
        disabled={create.isPending}
        className="rounded-xl border border-amber-400 px-4 py-2.5 font-semibold text-amber-300 disabled:opacity-60"
      >
        {create.isPending ? t("admin.saving") : t("admin.createEvent")}
      </button>
    </form>
  );
}

export function EventsPanel({ token }: { token: string }) {
  const { t, i18n } = useTranslation();
  const series = useAdminSeries(token);
  const events = useAdminEvents(token);

  return (
    <section className="flex flex-col gap-8">
      <div className="flex flex-col gap-3">
        {series.isPending && <p className="text-slate-400">{t("admin.loading")}</p>}
        {series.isError && <p role="alert">{t("admin.loadError")}</p>}
        {series.data?.length === 0 && <p className="text-slate-400">{t("admin.noSeries")}</p>}
        {series.data?.map((s) => (
          <article key={s.id} className="rounded-2xl border border-slate-700 bg-slate-900 p-4">
            <h3 className="font-semibold text-white">{s.cityName}</h3>
            <p className="text-sm text-slate-300">
              {t("admin.seriesLine", {
                weekday: t(longWeekdayKeys[s.weekday]),
                time: s.startTime,
                venue: s.venueName,
                capacity: s.capacity,
              })}
            </p>
            {s.status === "active" && <ScheduleForm token={token} series={s} />}
          </article>
        ))}
      </div>

      <div className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold text-white">{t("admin.eventsTitle")}</h2>
        {events.isPending && <p className="text-slate-400">{t("admin.loading")}</p>}
        {events.isError && <p role="alert">{t("admin.loadError")}</p>}
        {events.data?.length === 0 && <p className="text-slate-400">{t("admin.noEvents")}</p>}
        <ul className="flex flex-col gap-2">
          {events.data?.map((e) => (
            <li key={e.id} className="rounded-xl border border-slate-700 bg-slate-900 p-3">
              <p className="font-medium text-white">
                {formatInCity(e.startsAt, e.timezone, i18n.language)} · {e.cityName}
              </p>
              <p className="text-sm text-slate-300">
                {[
                  e.venueName,
                  t(`admin.eventStatus.${e.status}` satisfies MessageKey),
                  e.isPilot || e.priceCents === 0
                    ? t("admin.free")
                    : formatMoney(e.priceCents, e.currency, i18n.language),
                  t("admin.spots", { bookings: e.bookings, capacity: e.capacity }),
                ].join(" · ")}
              </p>
              <p className="text-xs text-slate-500">
                {t("admin.bookingCloses", {
                  date: formatInCity(e.bookingClosesAt, e.timezone, i18n.language),
                })}
              </p>
            </li>
          ))}
        </ul>
      </div>

      <SeriesForm token={token} />
    </section>
  );
}
