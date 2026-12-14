import { useQuery } from "@tanstack/react-query";
import { useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { api } from "../api/client";
import { Brand } from "../components/Brand";
import { primaryButton } from "../components/Field";
import { TableIllustration } from "../components/TableIllustration";
import { isDemo } from "../demo/mode";
import { PartyCard } from "../demo/PartyCard";
import { demoParty } from "../demo/party";
import type { MessageKey } from "../i18n/keys";

const steps: { title: MessageKey; body: MessageKey }[] = [
  { title: "home.step1Title", body: "home.step1Body" },
  { title: "home.step2Title", body: "home.step2Body" },
  { title: "home.step3Title", body: "home.step3Body" },
];

// One soft tint per step, so the list reads as three moments, not a form.
const stepTints = ["bg-rose-soft", "bg-sun-soft", "bg-sky-soft"];

const safety: MessageKey[] = ["home.safe1", "home.safe2", "home.safe3", "home.safe4"];

/**
 * The pitch, in the order the fears come up (docs/ux-guidelines.md, section 1):
 * what it is, how it works, why it is less scary than it sounds, why it is safe.
 */
export function HomePage() {
  const { t } = useTranslation();
  const party = useMemo(() => (isDemo ? demoParty() : undefined), []);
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

  // The pinned button shows up only once the main one has scrolled away.
  const mainCta = useRef<HTMLAnchorElement>(null);
  const [showSticky, setShowSticky] = useState(false);
  useEffect(() => {
    const el = mainCta.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(([entry]) => setShowSticky(!entry.isIntersecting));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  let statusKey: MessageKey = "home.apiLoading";
  if (health.isSuccess && health.data.status === "ok") {
    statusKey = "home.apiOk";
  } else if (health.isError || (health.data && health.data.status !== "ok")) {
    statusKey = "home.apiDown";
  }

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col gap-10 px-5 pt-4 pb-28">
      <header>
        <Brand />
      </header>

      <section className="warm-glow -mx-5 -mt-4 flex flex-col gap-5 px-5 pt-4">
        <TableIllustration className="mx-auto w-64 max-w-full" />
        <div className="flex flex-col gap-3">
          <p className="text-sm font-bold tracking-wide text-accent uppercase">
            {t("home.eyebrow")}
          </p>
          <h1 className="text-4xl leading-[1.08] font-black text-ink">
            {t("home.tagline" satisfies MessageKey)}
          </h1>
          <p className="text-lg text-muted">{t("home.pitch" satisfies MessageKey)}</p>
        </div>
        <div className="flex flex-col gap-2">
          <Link ref={mainCta} to="/cadastro" className={primaryButton + " text-lg"}>
            {t("home.cta" satisfies MessageKey)}
          </Link>
          <p className="text-center text-sm text-muted">{t("home.ctaNote")}</p>
        </div>
      </section>

      {party && (
        <section aria-labelledby="demo-party" className="flex flex-col gap-3">
          <h2 id="demo-party" className="text-xl font-black text-ink">
            {t("home.demoPartyTitle")}
          </h2>
          <PartyCard party={party} />
        </section>
      )}

      <section aria-labelledby="how" className="flex flex-col gap-4">
        <h2 id="how" className="text-2xl font-black text-ink">
          {t("home.howTitle")}
        </h2>
        <ol className="flex flex-col gap-3">
          {steps.map((step, i) => (
            <li key={step.title} className={`flex gap-4 rounded-[2rem] p-4 ${stepTints[i]}`}>
              <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-surface text-lg font-black text-brand shadow-sm">
                {i + 1}
              </span>
              <div>
                <h3 className="text-lg font-extrabold text-ink">{t(step.title)}</h3>
                <p className="text-ink/75">{t(step.body)}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <figure className="rounded-[2rem] bg-accent-soft p-5">
        <blockquote className="text-xl leading-snug font-extrabold text-ink">
          {t("home.researchQuote")}
        </blockquote>
        <figcaption className="mt-2 text-sm text-ink/75">{t("home.researchSource")}</figcaption>
      </figure>

      <section
        aria-labelledby="safe"
        className="flex flex-col gap-3 rounded-[2rem] bg-surface p-5 shadow-sm"
      >
        <h2 id="safe" className="text-2xl font-black text-ink">
          {t("home.safeTitle")}
        </h2>
        <ul className="flex flex-col gap-2.5">
          {safety.map((key) => (
            <li key={key} className="flex items-start gap-3">
              <svg
                viewBox="0 0 20 20"
                className="mt-0.5 size-5 shrink-0 text-accent"
                aria-hidden="true"
              >
                <circle cx="10" cy="10" r="9" fill="currentColor" opacity="0.15" />
                <path
                  d="M6 10.5l2.6 2.6L14 7.6"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
              <span className="text-ink">{t(key)}</span>
            </li>
          ))}
        </ul>
      </section>

      <footer
        aria-label={t("home.apiLabel" satisfies MessageKey)}
        className="flex items-center gap-2 text-xs text-muted"
      >
        <span
          aria-hidden="true"
          className={[
            "size-2 rounded-full",
            statusKey === "home.apiOk"
              ? "bg-accent"
              : statusKey === "home.apiDown"
                ? "bg-danger"
                : "bg-line",
          ].join(" ")}
        />
        <span>{t("home.apiLabel" satisfies MessageKey)}:</span>
        <span data-testid="api-status">{t(statusKey)}</span>
      </footer>

      {/* The main action stays within thumb reach while scrolling (section 2). */}
      <div
        className={[
          "fixed inset-x-0 bottom-0 z-10 bg-gradient-to-t from-canvas from-60% to-transparent px-5 pt-6 pb-[max(1rem,env(safe-area-inset-bottom))] transition-all duration-300 motion-reduce:transition-none",
          showSticky
            ? "translate-y-0 opacity-100"
            : "pointer-events-none translate-y-full opacity-0",
        ].join(" ")}
      >
        <div className="mx-auto max-w-md">
          <Link
            to="/cadastro"
            className={primaryButton + " w-full"}
            tabIndex={-1}
            aria-hidden="true"
          >
            {t("home.ctaSticky")}
          </Link>
        </div>
      </div>
    </main>
  );
}
