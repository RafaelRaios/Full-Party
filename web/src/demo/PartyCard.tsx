import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { Avatar } from "../components/Avatar";
import { localized } from "../signup/validation";
import { signupQuestions } from "./data";
import { sharedAffinities, type Party } from "./party";
import { useRevealed } from "./reveal";

/** Shared name: the card and the group page's header are the same container. */
export const partyTransition = "party-card";

export function formatPartyDate(iso: string, timezone: string, language: string): string {
  const text = new Intl.DateTimeFormat(language, {
    timeZone: timezone,
    weekday: "long",
    day: "2-digit",
    month: "2-digit",
  }).format(new Date(iso));
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export function formatPartyTime(iso: string, timezone: string, language: string): string {
  return new Intl.DateTimeFormat(language, {
    timeZone: timezone,
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(iso));
}

export function formatPrice(cents: number, currency: string, language: string): string {
  return new Intl.NumberFormat(language, { style: "currency", currency }).format(cents / 100);
}

/** "em 3 dias", "amanhã": how close the meetup is, in whole days. */
export function relativeDay(iso: string, language: string, now = new Date()): string {
  const days = Math.round((new Date(iso).getTime() - now.getTime()) / 86_400_000);
  return new Intl.RelativeTimeFormat(language, { numeric: "auto" }).format(days, "day");
}

export function optionLabel(questionKey: string, value: string, language: string): string {
  const option = signupQuestions
    .find((q) => q.key === questionKey)
    ?.options.find((o) => o.value === value);
  return option ? localized(option.label, language) : value;
}

/** Placeholder text, blurred: shows that something is there without telling what. */
export function Veiled({ children }: { children: string }) {
  return (
    <span className="select-none blur-[5px]" aria-hidden="true">
      {children}
    </span>
  );
}

/**
 * The collapsed view of the matched group. Before the reveal it shows the day,
 * the neighbourhood and one shared affinity, with the venue and faces veiled
 * (docs/ux-guidelines.md, 1b). Tapping it grows the card into the group page.
 */
export function PartyCard({ party }: { party: Party }) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language;
  const revealed = useRevealed();
  const top = sharedAffinities(party.members, 1)[0];

  return (
    <Link
      to="/encontro"
      viewTransition
      aria-label={revealed ? t("party.cardLabel") : t("party.cardLabelLocked")}
      className="pop-in group block overflow-hidden rounded-[2rem] bg-brand text-brand-ink shadow-xl shadow-brand/25 transition-transform active:scale-[0.99]"
      style={{ viewTransitionName: partyTransition }}
    >
      <div className="relative flex flex-col gap-3 p-5">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-2 text-xs font-extrabold tracking-wide uppercase">
            <span className="relative flex size-2.5">
              <span className="absolute inline-flex size-full animate-ping rounded-full bg-white opacity-60 motion-reduce:hidden" />
              <span className="relative inline-flex size-2.5 rounded-full bg-white" />
            </span>
            {t("party.ready")}
          </span>
          <span className="rounded-full bg-white/20 px-2.5 py-1 text-xs font-bold">
            {relativeDay(party.startsAt, lang)}
          </span>
        </div>
        <div>
          <p className="text-2xl leading-tight font-black">
            {formatPartyDate(party.startsAt, party.timezone, lang)} ·{" "}
            {formatPartyTime(party.startsAt, party.timezone, lang)}
          </p>
          <p className="mt-1 text-white/90">
            {revealed ? party.venueName : <Veiled>Taverna secreta</Veiled>} · {party.neighborhood}
          </p>
        </div>
        <div className="flex items-center justify-between gap-3">
          <div className="flex -space-x-2.5">
            {party.members.map((m) => (
              <Avatar
                key={m.firstName}
                name={m.firstName}
                color={m.color}
                hidden={!revealed && !m.isYou}
                className="border-brand"
              />
            ))}
          </div>
          <span className="text-sm font-bold">
            {t("party.people", { count: party.members.length })}
          </span>
        </div>
        {top && (
          <p className="rounded-2xl bg-white/15 px-3 py-2 text-sm font-semibold">
            {t("party.commonTeaser", {
              count: top.count,
              total: party.members.length,
              thing: optionLabel(top.questionKey, top.value, lang),
            })}
          </p>
        )}
        <span className="inline-flex items-center gap-1.5 self-end rounded-full bg-white px-4 py-2 text-sm font-extrabold text-brand">
          {revealed ? t("party.open") : t("party.reveal")}
          <span aria-hidden="true" className="transition-transform group-hover:translate-x-0.5">
            →
          </span>
        </span>
      </div>
    </Link>
  );
}
