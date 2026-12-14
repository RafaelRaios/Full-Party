import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { api } from "../api/client";
import { Avatar } from "../components/Avatar";
import { chipClass, inputClass } from "../components/Field";
import type { MessageKey } from "../i18n/keys";
import { useCities } from "../signup/api";
import { localized } from "../signup/validation";
import { useAdminSignups, type SignupSummary } from "./api";
import { personColor } from "./people";
import { Badge, Card, Empty, Loading } from "./ui";
import { shortWeekdayKeys } from "./weekdays";

/** Every question that may hold answers, to show labels instead of raw values. */
function useAllQuestions() {
  return useQuery({
    queryKey: ["profile-questions", "admin-all"],
    queryFn: async () => {
      const stages = ["signup", "before_first_event", "after_first_event", "anytime"] as const;
      const lists = await Promise.all(
        stages.map(async (stage) => {
          const { data } = await api.GET("/profile-questions/{stage}", {
            params: { path: { stage } },
          });
          return data?.questions ?? [];
        }),
      );
      return lists.flat();
    },
  });
}

export function SignupsPanel({ token }: { token: string }) {
  const { t, i18n } = useTranslation();
  const signups = useAdminSignups(token);
  const cities = useCities();
  const questions = useAllQuestions();
  const [city, setCity] = useState("");
  const [search, setSearch] = useState("");

  if (signups.isPending) return <Loading>{t("admin.loading")}</Loading>;
  if (signups.isError) return <p role="alert">{t("admin.loadError")}</p>;

  const term = search.trim().toLocaleLowerCase(i18n.language);
  const shown = signups.data.filter(
    (s) =>
      (!city || s.citySlug === city) &&
      (!term ||
        [s.firstName, s.email, s.phone]
          .filter(Boolean)
          .some((x) => x!.toLocaleLowerCase(i18n.language).includes(term))),
  );

  function answerText(s: SignupSummary): { prompt: string; values: string }[] {
    return s.answers.map((a) => {
      const q = questions.data?.find((x) => x.key === a.key);
      const labels = a.values.map((v) => {
        const option = q?.options.find((o) => o.value === v);
        return option ? localized(option.label, i18n.language) : v;
      });
      return { prompt: q ? localized(q.prompt, i18n.language) : a.key, values: labels.join(", ") };
    });
  }

  return (
    <section className="flex flex-col gap-4">
      <input
        type="search"
        aria-label={t("admin.search")}
        placeholder={t("admin.search")}
        className={inputClass}
        value={search}
        onChange={(e) => setSearch(e.target.value)}
      />
      <div className="flex gap-2 overflow-x-auto pb-1" role="group" aria-label={t("admin.city")}>
        <button
          type="button"
          aria-pressed={city === ""}
          className={`${chipClass(city === "")} shrink-0`}
          onClick={() => setCity("")}
        >
          {t("admin.allCities")}
        </button>
        {cities.data?.map((c) => (
          <button
            key={c.slug}
            type="button"
            aria-pressed={city === c.slug}
            className={`${chipClass(city === c.slug)} shrink-0`}
            onClick={() => setCity(c.slug)}
          >
            {c.name}
          </button>
        ))}
      </div>
      <p className="text-sm font-semibold text-muted">
        {t("admin.signupCount", { count: shown.length })}
      </p>
      {shown.length === 0 && <Empty>{t("admin.noSignups")}</Empty>}
      <ul className="grid gap-3 lg:grid-cols-2">
        {shown.map((s) => (
          <li key={s.id}>
            <Card className="!p-0">
              <details className="group">
                <summary className="flex cursor-pointer list-none items-center gap-3 p-4 [&::-webkit-details-marker]:hidden">
                  <Avatar name={s.firstName} color={personColor(s.id)} size="size-12" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-lg font-extrabold text-ink">{s.firstName}</p>
                    <p className="truncate text-sm text-muted">
                      {s.cityName}
                      {s.age !== undefined && ` · ${t("admin.age", { age: s.age })}`}
                    </p>
                  </div>
                  <div className="flex flex-col items-end gap-1">
                    <span className="text-xs text-muted">
                      {new Date(s.createdAt).toLocaleDateString(i18n.language, {
                        day: "2-digit",
                        month: "short",
                      })}
                    </span>
                    {s.answers.length === 0 && (
                      <Badge tone="sun">{t("admin.noProfileShort")}</Badge>
                    )}
                  </div>
                  <span
                    aria-hidden="true"
                    className="text-muted transition-transform group-open:rotate-180"
                  >
                    ▾
                  </span>
                </summary>
                <div className="flex flex-col gap-3 border-t border-line px-4 pt-3 pb-4 text-sm">
                  <p className="font-semibold break-all text-ink">{s.email ?? s.phone}</p>
                  <p className="text-muted">
                    {t("admin.signedUpOn", {
                      date: new Date(s.createdAt).toLocaleDateString(i18n.language),
                    })}
                    {s.acquisitionChannel &&
                      ` · ${t("admin.via", {
                        channel: t(`channel.${s.acquisitionChannel}` satisfies MessageKey),
                      })}`}
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {s.availability.map((a) => (
                      <Badge key={`${a.weekday}-${a.timeBand}`} tone="good">
                        {t(shortWeekdayKeys[a.weekday])} ·{" "}
                        {t(`timeBand.${a.timeBand}` satisfies MessageKey)}
                      </Badge>
                    ))}
                  </div>
                  {s.answers.length === 0 ? (
                    <p className="text-muted">{t("admin.noProfile")}</p>
                  ) : (
                    <dl className="grid gap-2">
                      {answerText(s).map((a) => (
                        <div key={a.prompt} className="rounded-2xl bg-raised px-3 py-2">
                          <dt className="text-xs text-muted">{a.prompt}</dt>
                          <dd className="font-semibold text-ink">{a.values}</dd>
                        </div>
                      ))}
                    </dl>
                  )}
                </div>
              </details>
            </Card>
          </li>
        ))}
      </ul>
    </section>
  );
}
