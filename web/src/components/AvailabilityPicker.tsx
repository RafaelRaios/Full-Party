import { useTranslation } from "react-i18next";
import type { MessageKey } from "../i18n/keys";
import { timeBands, type SlotKey } from "../signup/types";
import { chipClass } from "./Field";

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

/** One row per weekday (Monday first), one toggle per time band. */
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
      className="flex flex-col gap-2"
    >
      {weekdays.map((day) => (
        <div key={day.index} className="flex flex-wrap items-center gap-2">
          <span className="w-10 text-sm text-slate-400">{t(day.key)}</span>
          {timeBands.map((band) => {
            const slot: SlotKey = `${day.index}:${band}`;
            const selected = value.includes(slot);
            return (
              <button
                key={band}
                type="button"
                aria-pressed={selected}
                aria-label={`${t(day.key)} · ${t(`timeBand.${band}` satisfies MessageKey)}`}
                className={chipClass(selected)}
                onClick={() => toggle(slot)}
              >
                {t(`timeBand.${band}` satisfies MessageKey)}
              </button>
            );
          })}
        </div>
      ))}
    </div>
  );
}
