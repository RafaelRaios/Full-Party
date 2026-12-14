import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { localized } from "../signup/validation";
import { signupQuestions } from "./data";
import { sharedAffinities, type Party, type PartyMember } from "./party";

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

export function Avatar({
  member,
  size = "size-10",
  className = "",
}: {
  member: PartyMember;
  size?: string;
  className?: string;
}) {
  return (
    <span
      className={`flex ${size} shrink-0 items-center justify-center rounded-full border-2 border-surface font-bold text-white ${className}`}
      style={{ background: member.color }}
      aria-hidden="true"
    >
      {member.firstName.slice(0, 1)}
    </span>
  );
}

/**
 * The collapsed view of the matched group: date, place and faces at a glance.
 * Tapping it grows the card into the group page (docs/ux-guidelines.md, section 6).
 */
export function PartyCard({ party }: { party: Party }) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language;
  const top = sharedAffinities(party.members, 1)[0];

  return (
    <Link
      to="/encontro"
      viewTransition
      aria-label={t("party.cardLabel")}
      className="pop-in group block overflow-hidden rounded-3xl bg-brand text-brand-ink shadow-lg shadow-brand/25 transition-transform active:scale-[0.99]"
      style={{ viewTransitionName: partyTransition }}
    >
      <div className="relative flex flex-col gap-3 p-5">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-2 text-xs font-bold tracking-wide uppercase">
            <span className="relative flex size-2.5">
              <span className="absolute inline-flex size-full animate-ping rounded-full bg-white opacity-60 motion-reduce:hidden" />
              <span className="relative inline-flex size-2.5 rounded-full bg-white" />
            </span>
            {t("party.ready")}
          </span>
          <span className="rounded-full bg-white/20 px-2.5 py-1 text-xs font-semibold">
            {relativeDay(party.startsAt, lang)}
          </span>
        </div>
        <div>
          <p className="text-2xl leading-tight font-extrabold">
            {formatPartyDate(party.startsAt, party.timezone, lang)} ·{" "}
            {formatPartyTime(party.startsAt, party.timezone, lang)}
          </p>
          <p className="mt-1 text-white/90">
            {party.venueName} · {party.neighborhood}
          </p>
        </div>
        <div className="flex items-center justify-between gap-3">
          <div className="flex -space-x-2.5">
            {party.members.map((m) => (
              <Avatar key={m.firstName} member={m} className="border-brand" />
            ))}
          </div>
          <span className="text-sm font-semibold">
            {t("party.people", { count: party.members.length })}
          </span>
        </div>
        {top && (
          <p className="rounded-2xl bg-white/15 px-3 py-2 text-sm">
            {t("party.commonTeaser", {
              count: top.count,
              total: party.members.length,
              thing: optionLabel(top.questionKey, top.value, lang),
            })}
          </p>
        )}
        <span className="inline-flex items-center gap-1 self-end text-sm font-bold">
          {t("party.open")}
          <span aria-hidden="true" className="transition-transform group-hover:translate-x-0.5">
            →
          </span>
        </span>
      </div>
    </Link>
  );
}
