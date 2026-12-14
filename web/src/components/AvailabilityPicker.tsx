import { useTranslation } from "react-i18next";
import type { MessageKey } from "../i18n/keys";
import { timeBands, type SlotKey } from "../signup/types";

const weekdays: { index: number; key: MessageKey }[] = [
  { index: 1, key: "weekday.mon" },
  { index: 2, key: "weekday.tue" },
  { index: 3, key: "weekday.wed" },
  { index: 4, key: "weekday.thu" },
  { index: 5, key: "weekday.fri" },
  { index: 6, key: "weekday.sat" },
  { index: 0, key: "weekday.sun" },
];

interface Props {
  value: SlotKey[];
  onChange: (next: SlotKey[]) => void;
  invalid: boolean;
}

/**
 * A 7 × 4 grid: one row per weekday (Monday first), one column per time band.
 * Scans faster than 28 wrapped chips and fits a 320 px screen.
 */
export function AvailabilityPicker({ value, onChange, invalid }: Props) {
  const { t } = useTranslation();
  const toggle = (slot: SlotKey) =>
    onChange(value.includes(slot) ? value.filter((s) => s !== slot) : [...value, slot]);

  return (
    <div
      id="availability"
      role="group"
      aria-invalid={invalid}
      aria-describedby={invalid ? "availability-error" : undefined}
      className={[
        "grid grid-cols-[2.75rem_repeat(4,minmax(0,1fr))] gap-1.5 rounded-3xl border bg-surface p-3",
        invalid ? "border-danger" : "border-line",
      ].join(" ")}
    >
      <span aria-hidden="true" />
      {timeBands.map((band) => (
        <span
          key={band}
          aria-hidden="true"
          className="pb-1 text-center text-[0.7rem] leading-tight font-semibold text-muted"
        >
          {t(`timeBandShort.${band}` satisfies MessageKey)}
        </span>
      ))}
      {weekdays.map((day) => (
        <div key={day.index} className="contents">
          <span className="flex items-center text-sm font-semibold text-ink">{t(day.key)}</span>
          {timeBands.map((band) => {
            const slot: SlotKey = `${day.index}:${band}`;
            const selected = value.includes(slot);
            return (
              <button
                key={band}
                type="button"
                aria-pressed={selected}
                aria-label={`${t(day.key)} · ${t(`timeBand.${band}` satisfies MessageKey)}`}
                onClick={() => toggle(slot)}
                className={[
                  "flex h-11 items-center justify-center rounded-xl border text-base transition-colors active:scale-95",
                  selected
                    ? "border-brand bg-brand text-brand-ink"
                    : "border-line bg-raised/60 text-transparent hover:border-brand/60",
                ].join(" ")}
              >
                <svg viewBox="0 0 20 20" className="size-5" aria-hidden="true">
                  <path
                    d="M5 10.5l3.2 3.2L15 7"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.4"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </button>
            );
          })}
        </div>
      ))}
    </div>
  );
}
