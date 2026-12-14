import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Avatar } from "../components/Avatar";
import type { MessageKey } from "../i18n/keys";
import { useCities } from "../signup/api";
import {
  formatInCity,
  formatMoney,
  useAdminEvents,
  useAdminSignups,
  useAdminVenues,
  upcoming,
} from "./api";
import { personColor } from "./people";
import { Badge, Bar, Card, Empty, Loading, SectionTitle, Spots, Stat } from "./ui";

const day = 24 * 60 * 60 * 1000;

function countBy<T>(list: T[], key: (x: T) => string | undefined): [string, number][] {
  const counts = new Map<string, number>();
  for (const x of list) {
    const k = key(x);
    if (k) counts.set(k, (counts.get(k) ?? 0) + 1);
  }
  return [...counts.entries()].sort((a, b) => b[1] - a[1]);
}

/**
 * First tab: how the app is doing at a glance, built from the same admin
 * endpoints as the other tabs (no extra API).
 */
export function OverviewPanel({
  token,
  onOpen,
}: {
  token: string;
  onOpen: (tab: "signups" | "events") => void;
}) {
  const { t, i18n } = useTranslation();
  const signups = useAdminSignups(token);
  const events = useAdminEvents(token);
  const venues = useAdminVenues(token);
  const cities = useCities();
  // Read once per visit to the tab, so a re-render never shifts the numbers.
  const [now] = useState(() => Date.now());

  if (signups.isPending || events.isPending) return <Loading>{t("admin.loading")}</Loading>;
  if (signups.isError || events.isError) return <p role="alert">{t("admin.loadError")}</p>;

  const lastWeek = signups.data.filter((s) => now - new Date(s.createdAt).getTime() < 7 * day);
  const next = upcoming(events.data, now);
  const nextEvent = next[0];
  const past = events.data.filter((e) => e.status === "done");
  const attended = past.reduce((sum, e) => sum + e.bookings, 0);
  const byCity = countBy(signups.data, (s) => s.cityName);
  const byChannel = countBy(signups.data, (s) => s.acquisitionChannel);
  const maxCity = byCity[0]?.[1] ?? 0;
  const maxChannel = byChannel[0]?.[1] ?? 0;
  const statusOf = (name: string) => cities.data?.find((c) => c.name === name)?.status;

  return (
    <div className="flex flex-col gap-6">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat tint="brand" label={t("admin.statSignups")} value={signups.data.length} />
        <Stat
          tint="rose"
          label={t("admin.statWeek")}
          value={lastWeek.length}
          note={t("admin.statWeekNote")}
        />
        <Stat
          tint="sky"
          label={t("admin.statUpcoming")}
          value={next.length}
          note={t("admin.statVenues", { count: venues.data?.filter((v) => v.active).length ?? 0 })}
        />
        <Stat
          tint="sun"
          label={t("admin.statAttended")}
          value={attended}
          note={t("admin.statAttendedNote", { count: past.length })}
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="flex flex-col gap-4">
          <SectionTitle
            action={
              <button
                type="button"
                className="text-sm font-bold text-brand"
                onClick={() => onOpen("events")}
              >
                {t("admin.seeAll")}
              </button>
            }
          >
            {t("admin.nextEvent")}
          </SectionTitle>
          {nextEvent ? (
            <div className="flex flex-col gap-3">
              <div>
                <p className="text-2xl font-black text-ink capitalize">
                  {formatInCity(nextEvent.startsAt, nextEvent.timezone, i18n.language)}
                </p>
                <p className="text-muted">
                  {nextEvent.venueName} · {nextEvent.cityName}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Badge tone="good">
                  {t(`admin.eventStatus.${nextEvent.status}` satisfies MessageKey)}
                </Badge>
                <Badge tone="sun">
                  {nextEvent.isPilot || nextEvent.priceCents === 0
                    ? t("admin.free")
                    : formatMoney(nextEvent.priceCents, nextEvent.currency, i18n.language)}
                </Badge>
              </div>
              <Spots
                bookings={nextEvent.bookings}
                capacity={nextEvent.capacity}
                label={t("admin.spots", {
                  bookings: nextEvent.bookings,
                  capacity: nextEvent.capacity,
                })}
              />
            </div>
          ) : (
            <Empty>{t("admin.noEvents")}</Empty>
          )}
        </Card>

        <Card className="flex flex-col gap-4">
          <SectionTitle
            action={
              <button
                type="button"
                className="text-sm font-bold text-brand"
                onClick={() => onOpen("signups")}
              >
                {t("admin.seeAll")}
              </button>
            }
          >
            {t("admin.recentSignups")}
          </SectionTitle>
          {signups.data.length === 0 ? (
            <Empty>{t("admin.noSignups")}</Empty>
          ) : (
            <ul className="flex flex-col gap-3">
              {signups.data.slice(0, 5).map((s) => (
                <li key={s.id} className="flex items-center gap-3">
                  <Avatar name={s.firstName} color={personColor(s.id)} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-bold text-ink">{s.firstName}</p>
                    <p className="truncate text-sm text-muted">
                      {s.cityName}
                      {s.age !== undefined && ` · ${t("admin.age", { age: s.age })}`}
                    </p>
                  </div>
                  <span className="text-xs text-muted">
                    {new Date(s.createdAt).toLocaleDateString(i18n.language, {
                      day: "2-digit",
                      month: "short",
                    })}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card className="flex flex-col gap-4">
          <SectionTitle>{t("admin.byCity")}</SectionTitle>
          {byCity.length === 0 ? (
            <Empty>{t("admin.noSignups")}</Empty>
          ) : (
            byCity.map(([name, count]) => (
              <div key={name} className="flex flex-col gap-1">
                <Bar label={name} value={count} max={maxCity} />
                {statusOf(name) && statusOf(name) !== "validating" && (
                  <span className="text-xs text-muted">
                    {t(`admin.cityStatus.${statusOf(name)!}` satisfies MessageKey)}
                  </span>
                )}
              </div>
            ))
          )}
        </Card>

        <Card className="flex flex-col gap-4">
          <SectionTitle>{t("admin.byChannel")}</SectionTitle>
          {byChannel.length === 0 ? (
            <Empty>{t("admin.noSignups")}</Empty>
          ) : (
            byChannel.map(([channel, count]) => (
              <Bar
                key={channel}
                label={t(`channel.${channel}` as MessageKey)}
                value={count}
                max={maxChannel}
              />
            ))
          )}
        </Card>
      </div>
    </div>
  );
}
