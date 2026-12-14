import { useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { Field, inputClass, primaryButton } from "../components/Field";
import type { MessageKey } from "../i18n/keys";
import { useCities } from "../signup/api";
import { useAdminVenues, useCreateVenue, venueKinds, type VenueKind } from "./api";
import { useFieldError } from "./fieldError";
import { AddDisclosure, Badge, Card, Empty, Loading } from "./ui";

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

  function submit(e: FormEvent, close: () => void) {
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
      {
        onSuccess: () => {
          setForm({ ...empty, citySlug: form.citySlug });
          close();
        },
      },
    );
  }

  return (
    <section className="flex flex-col gap-4">
      <AddDisclosure label={t("admin.addVenue")} closeLabel={t("admin.cancel")}>
        {(close) => (
          <form onSubmit={(e) => submit(e, close)} noValidate className="flex flex-col gap-4">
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
            <button type="submit" disabled={create.isPending} className={primaryButton}>
              {create.isPending ? t("admin.saving") : t("admin.addVenue")}
            </button>
          </form>
        )}
      </AddDisclosure>

      {venues.isPending && <Loading>{t("admin.loading")}</Loading>}
      {venues.isError && <p role="alert">{t("admin.loadError")}</p>}
      {venues.data?.length === 0 && <Empty>{t("admin.noVenues")}</Empty>}
      <ul className="grid gap-3 sm:grid-cols-2">
        {venues.data?.map((v) => (
          <li key={v.id}>
            <Card className="flex h-full flex-col gap-2">
              <div className="flex items-start justify-between gap-2">
                <p className="text-lg font-extrabold text-ink">{v.name}</p>
                {v.active ? (
                  <Badge tone="good">{t("admin.active")}</Badge>
                ) : (
                  <Badge>{t("admin.inactive")}</Badge>
                )}
              </div>
              <div className="flex flex-wrap gap-1.5">
                <Badge tone="warm">{t(`admin.venueKind.${v.kind}` satisfies MessageKey)}</Badge>
                <Badge tone="sun">{v.cityName}</Badge>
              </div>
              {(v.neighborhood || v.address) && (
                <p className="text-sm text-muted">
                  {[v.address, v.neighborhood].filter(Boolean).join(" · ")}
                </p>
              )}
              {v.notes && (
                <p className="rounded-2xl bg-raised px-3 py-2 text-sm text-ink">{v.notes}</p>
              )}
            </Card>
          </li>
        ))}
      </ul>
    </section>
  );
}
