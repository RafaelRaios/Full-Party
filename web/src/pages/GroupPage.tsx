import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { Avatar } from "../components/Avatar";
import { Brand } from "../components/Brand";
import { primaryButton, secondaryButton } from "../components/Field";
import { partyTitle } from "../components/partyTitle";
import {
  formatPartyDate,
  formatPartyTime,
  formatPrice,
  optionLabel,
  partyTransition,
  relativeDay,
  Veiled,
} from "../demo/PartyCard";
import { demoParty, partyCalendar, sharedAffinities } from "../demo/party";
import { RevealSheet } from "../demo/RevealSheet";
import { setRevealed, useRevealed } from "../demo/reveal";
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

/** Swaps the page with a View Transition where the browser has one. */
function withTransition(update: () => void) {
  const doc = document as Document & { startViewTransition?: (cb: () => void) => unknown };
  const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  if (doc.startViewTransition && !reduce) doc.startViewTransition(update);
  else update();
}

/**
 * The matched group, expanded: each section answers the next worry in order
 * (when and where, who, what we share, how to start talking, what to do there).
 * Before the reveal, the venue and the people stay veiled and the page asks for
 * the account and the payment (docs/ux-guidelines.md, 1 and 1b).
 * Demo only: matching is not in the API yet.
 */
export function GroupPage() {
  const { t, i18n } = useTranslation();
  const lang = i18n.language;
  const party = useMemo(() => demoParty(), []);
  const shared = useMemo(() => sharedAffinities(party.members), [party]);
  const revealed = useRevealed();
  const [sheet, setSheet] = useState(false);
  const [icebreaker, setIcebreaker] = useState(0);
  const [cantGo, setCantGo] = useState(false);

  const date = formatPartyDate(party.startsAt, party.timezone, lang);
  const time = formatPartyTime(party.startsAt, party.timezone, lang);
  const price = formatPrice(party.priceCents, party.currency, lang);
  const calendarHref = `data:text/calendar;charset=utf-8,${encodeURIComponent(
    partyCalendar(party, t("party.calendarTitle", { venue: party.venueName })),
  )}`;
  const mapsHref = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
    `${party.venueName}, ${party.neighborhood}, ${party.cityName}`,
  )}`;

  const reveal = () => {
    setSheet(false);
    withTransition(() => setRevealed(true));
  };

  return (
    <main
      className={`mx-auto flex min-h-dvh max-w-md flex-col gap-6 px-5 pt-4 ${revealed ? "pb-10" : "pb-36"}`}
    >
      <header className="flex items-center justify-between">
        <Brand />
        <Link to="/" className="text-sm font-bold text-muted">
          {t("party.back")}
        </Link>
      </header>

      <section
        aria-labelledby="party-title"
        className="overflow-hidden rounded-[2rem] bg-brand text-brand-ink shadow-xl shadow-brand/25"
        style={{ viewTransitionName: partyTransition }}
      >
        <div className="flex flex-col gap-4 p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-extrabold tracking-wide uppercase">
              {t("party.ready")}
            </span>
            <span className="rounded-full bg-white/20 px-2.5 py-1 text-xs font-bold">
              {relativeDay(party.startsAt, lang)}
            </span>
          </div>
          <div>
            <h1 id="party-title" className="text-3xl leading-tight font-black">
              {date}
              <br />
              {time}
            </h1>
            <p className="mt-2 text-lg font-bold">
              {revealed ? party.venueName : <Veiled>Taverna secreta</Veiled>}
            </p>
            <p className="text-white/90">
              {revealed ? `${party.address} · ` : ""}
              {party.neighborhood}
            </p>
          </div>
          {revealed ? (
            <div className="flex flex-wrap gap-2">
              <a
                href={calendarHref}
                download="roll-party.ics"
                className="inline-flex min-h-11 items-center rounded-full bg-white px-4 text-sm font-extrabold text-brand"
              >
                {t("party.addToCalendar")}
              </a>
              <a
                href={mapsHref}
                target="_blank"
                rel="noreferrer"
                className="inline-flex min-h-11 items-center rounded-full border-2 border-white/60 px-4 text-sm font-extrabold"
              >
                {t("party.directions")}
              </a>
            </div>
          ) : (
            <p className="rounded-2xl bg-white/15 px-3 py-2 text-sm font-semibold">
              {t("party.lockedNote")}
            </p>
          )}
        </div>
      </section>

      <section aria-labelledby="who" className="flex flex-col gap-3">
        <h2 id="who" className="text-xl font-black text-ink">
          {t("party.whoTitle", { count: party.members.length })}
        </h2>
        <ul className="grid grid-cols-1 gap-2.5">
          {party.members.map((m, i) => {
            const hidden = !revealed && !m.isYou;
            return (
              <li
                key={m.firstName}
                className="pop-in flex items-center gap-3 rounded-3xl border border-line bg-surface p-3 shadow-sm"
                style={{ animationDelay: `${100 + i * 70}ms` }}
              >
                <Avatar name={m.firstName} color={m.color} size="size-12" hidden={hidden} />
                <div className="min-w-0 flex-1">
                  <p className="font-extrabold text-ink">
                    {m.isYou ? t("party.you") : hidden ? <Veiled>Alguém</Veiled> : m.firstName}
                  </p>
                  <p className="text-sm font-bold text-brand">
                    {t(partyTitle(m.answers.game_styles))}
                  </p>
                  <p className="truncate text-sm text-muted">
                    {(m.answers.music_taste ?? [])
                      .map((v) => optionLabel("music_taste", v, lang))
                      .join(" · ")}
                  </p>
                </div>
              </li>
            );
          })}
        </ul>
        <p className="text-sm text-muted">{revealed ? t("party.privacy") : t("party.whoLocked")}</p>
      </section>

      {shared.length > 0 && (
        <section
          aria-labelledby="common"
          className="flex flex-col gap-3 rounded-[2rem] bg-accent-soft p-5"
        >
          <h2 id="common" className="text-xl font-black text-ink">
            {t("party.commonTitle")}
          </h2>
          <ul className="flex flex-col gap-2.5">
            {shared.map((s) => (
              <li key={`${s.questionKey}:${s.value}`} className="flex items-center gap-3">
                <span className="flex h-8 min-w-12 items-center justify-center rounded-full bg-surface px-2 text-sm font-black text-accent">
                  {s.count}/{party.members.length}
                </span>
                <span className="font-semibold text-ink">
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
        className="flex flex-col gap-3 rounded-[2rem] bg-sun-soft p-5"
      >
        <h2 id="icebreaker" className="text-xs font-extrabold tracking-wide text-brand uppercase">
          {t("party.icebreakerTitle")}
        </h2>
        <p key={icebreaker} className="pop-in text-xl leading-snug font-extrabold text-ink">
          “{t(icebreakers[icebreaker])}”
        </p>
        <button
          type="button"
          className="self-start rounded-full bg-surface px-4 py-2 text-sm font-extrabold text-brand shadow-sm"
          onClick={() => setIcebreaker((icebreaker + 1) % icebreakers.length)}
        >
          {t("party.anotherQuestion")}
        </button>
      </section>

      <section aria-labelledby="how" className="flex flex-col gap-3">
        <h2 id="how" className="text-xl font-black text-ink">
          {t("party.howTitle")}
        </h2>
        <ol className="flex flex-col gap-3">
          {howItGoes.map((key, i) => (
            <li key={key} className="flex items-start gap-3">
              <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-brand-soft text-sm font-black text-brand">
                {i + 1}
              </span>
              <span className="pt-1 text-ink">{t(key)}</span>
            </li>
          ))}
        </ol>
      </section>

      {revealed ? (
        <div className="flex flex-col gap-3">
          {cantGo ? (
            <p role="status" className="rounded-3xl bg-raised p-4 text-ink">
              {t("party.cantGoDone")}
            </p>
          ) : (
            <button type="button" className={secondaryButton} onClick={() => setCantGo(true)}>
              {t("party.cantGo")}
            </button>
          )}
          <button
            type="button"
            className="self-center text-sm font-bold text-muted underline-offset-4 hover:underline"
            onClick={() => withTransition(() => setRevealed(false))}
          >
            {t("party.relock")}
          </button>
        </div>
      ) : (
        // The ask stays within thumb reach, with the price visible before it.
        <div className="fixed inset-x-0 bottom-0 z-10 bg-gradient-to-t from-canvas from-70% to-transparent px-5 pt-8 pb-[max(1rem,env(safe-area-inset-bottom))]">
          <div className="mx-auto flex max-w-md flex-col gap-2">
            <button type="button" className={primaryButton} onClick={() => setSheet(true)}>
              {t("party.revealCta", { price })}
            </button>
            <button
              type="button"
              className="self-center text-sm font-bold text-muted underline-offset-4 hover:underline"
              onClick={reveal}
            >
              {t("party.skipDemo")}
            </button>
          </div>
        </div>
      )}

      {sheet && <RevealSheet party={party} onClose={() => setSheet(false)} onRevealed={reveal} />}
    </main>
  );
}
