import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { api } from "../api/client";
import type { MessageKey } from "../i18n/keys";

export function HomePage() {
  const { t } = useTranslation();
  const health = useQuery({
    queryKey: ["healthz"],
    queryFn: async () => {
      // 503 also carries a Health body; any non-2xx counts as "down".
      const { data, response } = await api.GET("/healthz");
      if (!response.ok || !data) {
        throw new Error(`http ${response.status}`);
      }
      return data;
    },
    retry: false,
  });

  let statusKey: MessageKey = "home.apiLoading";
  if (health.isSuccess && health.data.status === "ok") {
    statusKey = "home.apiOk";
  } else if (health.isError || (health.data && health.data.status !== "ok")) {
    statusKey = "home.apiDown";
  }

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-6 px-4 py-10">
      <p className="text-sm tracking-wide text-slate-400 uppercase">
        {t("brand.name" satisfies MessageKey)}
      </p>
      <h1 className="text-3xl font-semibold text-white">
        {t("home.tagline" satisfies MessageKey)}
      </h1>
      <p className="text-slate-300">{t("home.pitch" satisfies MessageKey)}</p>
      <Link
        to="/cadastro"
        className="rounded-xl bg-amber-400 px-4 py-3 text-center text-base font-semibold text-slate-900 hover:bg-amber-300"
      >
        {t("home.cta" satisfies MessageKey)}
      </Link>
      <section
        aria-label={t("home.apiLabel" satisfies MessageKey)}
        className="rounded-2xl border border-slate-700 bg-slate-900 p-4"
      >
        <p className="text-sm text-slate-400">{t("home.apiLabel" satisfies MessageKey)}</p>
        <p data-testid="api-status" className="mt-2 text-lg text-slate-100">
          {t(statusKey)}
        </p>
      </section>
    </main>
  );
}
