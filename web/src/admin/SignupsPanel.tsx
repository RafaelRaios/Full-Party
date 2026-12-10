import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { api } from "../api/client";
import { inputClass } from "../components/Field";
import type { MessageKey } from "../i18n/keys";
import { useCities } from "../signup/api";
import { localized } from "../signup/validation";
import { useAdminSignups, type SignupSummary } from "./api";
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

  if (signups.isPending) return <p className="text-slate-400">{t("admin.loading")}</p>;
  if (signups.isError) return <p role="alert">{t("admin.loadError")}</p>;

  const shown = city ? signups.data.filter((s) => s.citySlug === city) : signups.data;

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
      <div className="flex items-center justify-between gap-3">
        <p className="text-slate-300">{t("admin.signupCount", { count: shown.length })}</p>
        <select
          aria-label={t("admin.city")}
          className={`${inputClass} max-w-48`}
          value={city}
          onChange={(e) => setCity(e.target.value)}
        >
          <option value="">{t("admin.allCities")}</option>
          {cities.data?.map((c) => (
            <option key={c.slug} value={c.slug}>
              {c.name}
            </option>
          ))}
        </select>
      </div>
      {shown.length === 0 && <p className="text-slate-400">{t("admin.noSignups")}</p>}
      <ul className="flex flex-col gap-3">
        {shown.map((s) => (
          <li key={s.id} className="rounded-2xl border border-slate-700 bg-slate-900 p-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="text-lg font-semibold text-white">{s.firstName}</h3>
              <span className="text-sm text-slate-400">
                {s.cityName}
                {s.age !== undefined && ` · ${t("admin.age", { age: s.age })}`}
              </span>
            </div>
            <p className="text-sm text-slate-300">{s.email ?? s.phone}</p>
            <p className="text-xs text-slate-500">
              {t("admin.signedUpOn", {
                date: new Date(s.createdAt).toLocaleDateString(i18n.language),
              })}
              {s.acquisitionChannel &&
                ` · ${t("admin.via", {
                  channel: t(`channel.${s.acquisitionChannel}` satisfies MessageKey),
                })}`}
            </p>
            <p className="mt-2 text-sm text-slate-300">
              <span className="text-slate-400">{t("admin.availability")}: </span>
              {s.availability
                .map(
                  (a) =>
                    `${t(shortWeekdayKeys[a.weekday])} ${t(`timeBand.${a.timeBand}` satisfies MessageKey)}`,
                )
                .join(" · ")}
            </p>
            {s.answers.length === 0 ? (
              <p className="mt-2 text-sm text-slate-500">{t("admin.noProfile")}</p>
            ) : (
              <dl className="mt-2 grid gap-1 text-sm">
                {answerText(s).map((a) => (
                  <div key={a.prompt}>
                    <dt className="inline text-slate-400">{a.prompt} </dt>
                    <dd className="inline text-slate-200">{a.values}</dd>
                  </div>
                ))}
              </dl>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
