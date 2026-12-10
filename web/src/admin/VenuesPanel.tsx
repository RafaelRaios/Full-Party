import { useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { Field, inputClass } from "../components/Field";
import type { MessageKey } from "../i18n/keys";
import { useCities } from "../signup/api";
import { useAdminVenues, useCreateVenue, venueKinds, type VenueKind } from "./api";
import { useFieldError } from "./fieldError";

const empty = {
  citySlug: "",
  name: "",
  kind: "board_game_bar" as VenueKind,
  neighborhood: "",
  address: "",
  notes: "",
};

export function VenuesPanel({ token }: { token: string }) {
  const { t } = useTranslation();
  const venues = useAdminVenues(token);
  const cities = useCities();
  const create = useCreateVenue(token);
  const [form, setForm] = useState(empty);
  const fieldError = useFieldError(create.error);

  function submit(e: FormEvent) {
    e.preventDefault();
    create.mutate(
      {
        citySlug: form.citySlug,
        name: form.name,
        kind: form.kind,
        neighborhood: form.neighborhood || undefined,
        address: form.address || undefined,
        notes: form.notes || undefined,
      },
      { onSuccess: () => setForm({ ...empty, citySlug: form.citySlug }) },
    );
  }

  return (
    <section className="flex flex-col gap-6">
      <form onSubmit={submit} noValidate className="flex flex-col gap-4">
        <Field id="venue-city" label={t("admin.city")} error={fieldError("citySlug")}>
          <select
            id="venue-city"
            className={inputClass}
            value={form.citySlug}
            onChange={(e) => setForm({ ...form, citySlug: e.target.value })}
          >
            <option value="">{t("admin.cityPlaceholder")}</option>
            {cities.data?.map((c) => (
              <option key={c.slug} value={c.slug}>
                {c.name}
              </option>
            ))}
          </select>
        </Field>
        <Field id="venue-name" label={t("admin.venueName")} error={fieldError("name")}>
          <input
            id="venue-name"
            className={inputClass}
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
          />
        </Field>
        <Field id="venue-kind" label={t("admin.venueKindLabel")} error={fieldError("kind")}>
          <select
            id="venue-kind"
            className={inputClass}
            value={form.kind}
            onChange={(e) => setForm({ ...form, kind: e.target.value as VenueKind })}
          >
            {venueKinds.map((k) => (
              <option key={k} value={k}>
                {t(`admin.venueKind.${k}` satisfies MessageKey)}
              </option>
            ))}
          </select>
        </Field>
        <Field
          id="venue-neighborhood"
          label={t("admin.neighborhood")}
          error={fieldError("neighborhood")}
        >
          <input
            id="venue-neighborhood"
            className={inputClass}
            value={form.neighborhood}
            onChange={(e) => setForm({ ...form, neighborhood: e.target.value })}
          />
        </Field>
        <Field id="venue-address" label={t("admin.address")} error={fieldError("address")}>
          <input
            id="venue-address"
            className={inputClass}
            value={form.address}
            onChange={(e) => setForm({ ...form, address: e.target.value })}
          />
        </Field>
        <Field id="venue-notes" label={t("admin.notes")} error={fieldError("notes")}>
          <textarea
            id="venue-notes"
            className={inputClass}
            rows={2}
            value={form.notes}
            onChange={(e) => setForm({ ...form, notes: e.target.value })}
          />
        </Field>
        {create.error?.kind === "unexpected" && <p role="alert">{t("admin.genericError")}</p>}
        <button
          type="submit"
          disabled={create.isPending}
          className="rounded-xl bg-amber-400 px-4 py-3 font-semibold text-slate-900 disabled:opacity-60"
        >
          {create.isPending ? t("admin.saving") : t("admin.addVenue")}
        </button>
      </form>

      {venues.isPending && <p className="text-slate-400">{t("admin.loading")}</p>}
      {venues.isError && <p role="alert">{t("admin.loadError")}</p>}
      {venues.data?.length === 0 && <p className="text-slate-400">{t("admin.noVenues")}</p>}
      <ul className="flex flex-col gap-2">
        {venues.data?.map((v) => (
          <li key={v.id} className="rounded-xl border border-slate-700 bg-slate-900 p-3">
            <p className="font-medium text-white">
              {v.name}
              {!v.active && (
                <span className="text-sm text-slate-500"> · {t("admin.inactive")}</span>
              )}
            </p>
            <p className="text-sm text-slate-400">
              {[t(`admin.venueKind.${v.kind}` satisfies MessageKey), v.neighborhood, v.cityName]
                .filter(Boolean)
                .join(" · ")}
            </p>
            {v.address && <p className="text-sm text-slate-400">{v.address}</p>}
            {v.notes && <p className="text-sm text-slate-500">{v.notes}</p>}
          </li>
        ))}
      </ul>
    </section>
  );
}
