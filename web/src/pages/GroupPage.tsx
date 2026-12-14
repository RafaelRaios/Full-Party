import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { Brand } from "../components/Brand";
import { primaryButton, secondaryButton } from "../components/Field";
import { partyTitle } from "../components/partyTitle";
import {
  Avatar,
  formatPartyDate,
  formatPartyTime,
  optionLabel,
  partyTransition,
  relativeDay,
} from "../demo/PartyCard";
import { demoParty, partyCalendar, sharedAffinities } from "../demo/party";
import type { MessageKey } from "../i18n/keys";

const icebreakers: MessageKey[] = [
  "party.icebreakers.0",
  "party.icebreakers.1",
  "party.icebreakers.2",
  "party.icebreakers.3",
];

const howItGoes: MessageKey[] = [
  "party.howItGoes.0",
  "party.howItGoes.1",
  "party.howItGoes.2",
  "party.howItGoes.3",
];

/**
 * The matched group, expanded: each section answers the next worry in order
 * (when and where, who, what we share, how to start talking, what to do there).
 * Demo only: matching is not in the API yet (docs/ux-guidelines.md, section 1).
 */
export function GroupPage() {
  const { t, i18n } = useTranslation();
  const lang = i18n.language;
  const party = useMemo(() => demoParty(), []);
  const shared = useMemo(() => sharedAffinities(party.members), [party]);
  const [icebreaker, setIcebreaker] = useState(0);
  const [cantGo, setCantGo] = useState(false);

  const date = formatPartyDate(party.startsAt, party.timezone, lang);
  const time = formatPartyTime(party.startsAt, party.timezone, lang);
  const calendarHref = `data:text/calendar;charset=utf-8,${encodeURIComponent(
    partyCalendar(party, t("party.calendarTitle", { venue: party.venueName })),
  )}`;
  const mapsHref = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
    `${party.venueName}, ${party.neighborhood}, ${party.cityName}`,
  )}`;

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col gap-6 px-5 pt-4 pb-10">
      <header className="flex items-center justify-between">
        <Brand />
        <Link to="/" className="text-sm font-semibold text-muted">
          {t("party.back")}
        </Link>
      </header>

      <section
        aria-labelledby="party-title"
        className="overflow-hidden rounded-3xl bg-brand text-brand-ink shadow-lg shadow-brand/25"
        style={{ viewTransitionName: partyTransition }}
      >
        <div className="flex flex-col gap-4 p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold tracking-wide uppercase">{t("party.ready")}</span>
            <span className="rounded-full bg-white/20 px-2.5 py-1 text-xs font-semibold">
              {relativeDay(party.startsAt, lang)}
            </span>
          </div>
          <div>
            <h1 id="party-title" className="text-3xl leading-tight font-extrabold">
              {date}
              <br />
              {time}
            </h1>
            <p className="mt-2 text-lg font-semibold">{party.venueName}</p>
            <p className="text-white/90">
              {party.address} · {party.neighborhood}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <a
              href={calendarHref}
              download="roll-party.ics"
              className="inline-flex min-h-11 items-center rounded-2xl bg-white px-4 text-sm font-bold text-brand"
            >
              {t("party.addToCalendar")}
            </a>
            <a
              href={mapsHref}
              target="_blank"
              rel="noreferrer"
              className="inline-flex min-h-11 items-center rounded-2xl border border-white/60 px-4 text-sm font-bold"
            >
              {t("party.directions")}
            </a>
          </div>
        </div>
      </section>

      <section aria-labelledby="who" className="flex flex-col gap-3">
        <h2 id="who" className="text-lg font-bold text-ink">
          {t("party.whoTitle", { count: party.members.length })}
        </h2>
        <ul className="grid grid-cols-1 gap-2.5">
          {party.members.map((m, i) => (
            <li
              key={m.firstName}
              className="pop-in flex items-center gap-3 rounded-2xl border border-line bg-surface p-3 shadow-sm"
              style={{ animationDelay: `${100 + i * 70}ms` }}
            >
              <Avatar member={m} size="size-12" className="text-lg" />
              <div className="min-w-0 flex-1">
                <p className="font-bold text-ink">{m.isYou ? t("party.you") : m.firstName}</p>
                <p className="text-sm font-semibold text-brand">
                  {t(partyTitle(m.answers.game_styles))}
                </p>
                <p className="truncate text-sm text-muted">
                  {(m.answers.music_taste ?? [])
                    .map((v) => optionLabel("music_taste", v, lang))
                    .join(" · ")}
                </p>
              </div>
            </li>
          ))}
        </ul>
        <p className="text-sm text-muted">{t("party.privacy")}</p>
      </section>

      {shared.length > 0 && (
        <section
          aria-labelledby="common"
          className="flex flex-col gap-3 rounded-3xl bg-accent-soft p-5"
        >
          <h2 id="common" className="text-lg font-bold text-ink">
            {t("party.commonTitle")}
          </h2>
          <ul className="flex flex-col gap-2.5">
            {shared.map((s) => (
              <li key={`${s.questionKey}:${s.value}`} className="flex items-center gap-3">
                <span className="flex h-8 min-w-12 items-center justify-center rounded-full bg-surface px-2 text-sm font-extrabold text-accent">
                  {s.count}/{party.members.length}
                </span>
                <span className="font-medium text-ink">
                  {optionLabel(s.questionKey, s.value, lang)}
                </span>
              </li>
            ))}
          </ul>
          <p className="text-sm text-ink/80">{t("party.commonWhy")}</p>
        </section>
      )}

      <section
        aria-labelledby="icebreaker"
        className="flex flex-col gap-3 rounded-3xl border border-line bg-surface p-5 shadow-sm"
      >
        <h2 id="icebreaker" className="text-xs font-bold tracking-wide text-brand uppercase">
          {t("party.icebreakerTitle")}
        </h2>
        <p key={icebreaker} className="pop-in text-xl leading-snug font-bold text-ink">
          “{t(icebreakers[icebreaker])}”
        </p>
        <button
          type="button"
          className="self-start text-sm font-bold text-brand underline-offset-4 hover:underline"
          onClick={() => setIcebreaker((icebreaker + 1) % icebreakers.length)}
        >
          {t("party.anotherQuestion")}
        </button>
      </section>

      <section aria-labelledby="how" className="flex flex-col gap-3">
        <h2 id="how" className="text-lg font-bold text-ink">
          {t("party.howTitle")}
        </h2>
        <ol className="flex flex-col gap-3">
          {howItGoes.map((key, i) => (
            <li key={key} className="flex items-start gap-3">
              <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-brand-soft text-sm font-bold text-brand">
                {i + 1}
              </span>
              <span className="pt-0.5 text-ink">{t(key)}</span>
            </li>
          ))}
        </ol>
      </section>

      <div className="flex flex-col gap-3">
        {cantGo ? (
          <p role="status" className="rounded-2xl bg-raised p-4 text-ink">
            {t("party.cantGoDone")}
          </p>
        ) : (
          <button type="button" className={secondaryButton} onClick={() => setCantGo(true)}>
            {t("party.cantGo")}
          </button>
        )}
        <Link to="/cadastro" className={primaryButton}>
          {t("party.signupCta")}
        </Link>
      </div>
    </main>
  );
}
