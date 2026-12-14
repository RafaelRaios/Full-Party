import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { inputClass } from "./Field";

interface Props {
  id: string;
  label: string;
  hint?: string;
  error?: string;
  /** yyyy-mm-dd, or "" while incomplete. */
  value: string;
  onChange: (next: string) => void;
  /** Bounds as yyyy-mm-dd (birthDateBounds): the years offered go from max down to min. */
  min: string;
  max: string;
}

const pad = (n: number) => String(n).padStart(2, "0");

/**
 * Day, month and year as three lists. On a phone each one opens the native
 * wheel, and the years start at the youngest allowed age, so nobody has to
 * scroll a calendar back from today (docs/ux-guidelines.md, section 2).
 */
export function BirthDatePicker({ id, label, hint, error, value, onChange, min, max }: Props) {
  const { t, i18n } = useTranslation();
  const [initYear, initMonth, initDay] = value ? value.split("-") : ["", "", ""];
  const [parts, setParts] = useState({ day: initDay, month: initMonth, year: initYear });

  const years = useMemo(() => {
    const list: number[] = [];
    for (let y = Number(max.slice(0, 4)); y >= Number(min.slice(0, 4)); y--) list.push(y);
    return list;
  }, [min, max]);

  const months = useMemo(() => {
    const format = new Intl.DateTimeFormat(i18n.language, { month: "long", timeZone: "UTC" });
    return Array.from({ length: 12 }, (_, i) => {
      const name = format.format(new Date(Date.UTC(2000, i, 1)));
      return name.charAt(0).toUpperCase() + name.slice(1);
    });
  }, [i18n.language]);

  // February 29 only in leap years; 31 only in long months.
  const daysInMonth =
    parts.month && parts.year
      ? new Date(Date.UTC(Number(parts.year), Number(parts.month), 0)).getUTCDate()
      : parts.month
        ? new Date(Date.UTC(2000, Number(parts.month), 0)).getUTCDate()
        : 31;

  const update = (next: Partial<typeof parts>) => {
    const merged = { ...parts, ...next };
    if (merged.day && merged.month) {
      const limit = new Date(
        Date.UTC(Number(merged.year || 2000), Number(merged.month), 0),
      ).getUTCDate();
      if (Number(merged.day) > limit) merged.day = "";
    }
    setParts(merged);
    onChange(
      merged.day && merged.month && merged.year
        ? `${merged.year}-${merged.month}-${merged.day}`
        : "",
    );
  };

  const describedBy = error ? `${id}-error` : hint ? `${id}-hint` : undefined;
  const selectClass = inputClass + " px-3";

  return (
    <fieldset className="flex flex-col gap-1.5" aria-describedby={describedBy}>
      <legend className="mb-1.5 text-sm font-semibold text-ink">{label}</legend>
      <div className="grid grid-cols-[1fr_1.6fr_1.2fr] gap-2">
        <select
          id={id}
          aria-label={t("signup.birthDay")}
          aria-invalid={Boolean(error)}
          className={selectClass}
          value={parts.day}
          onChange={(e) => update({ day: e.target.value })}
        >
          <option value="">{t("signup.birthDay")}</option>
          {Array.from({ length: daysInMonth }, (_, i) => (
            <option key={i + 1} value={pad(i + 1)}>
              {i + 1}
            </option>
          ))}
        </select>
        <select
          aria-label={t("signup.birthMonth")}
          aria-invalid={Boolean(error)}
          className={selectClass}
          value={parts.month}
          onChange={(e) => update({ month: e.target.value })}
        >
          <option value="">{t("signup.birthMonth")}</option>
          {months.map((name, i) => (
            <option key={name} value={pad(i + 1)}>
              {name}
            </option>
          ))}
        </select>
        <select
          aria-label={t("signup.birthYear")}
          aria-invalid={Boolean(error)}
          className={selectClass}
          value={parts.year}
          onChange={(e) => update({ year: e.target.value })}
        >
          <option value="">{t("signup.birthYear")}</option>
          {years.map((y) => (
            <option key={y} value={String(y)}>
              {y}
            </option>
          ))}
        </select>
      </div>
      {hint && !error && (
        <p id={`${id}-hint`} className="text-sm text-muted">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} role="alert" className="text-sm font-medium text-danger">
          {error}
        </p>
      )}
    </fieldset>
  );
}
