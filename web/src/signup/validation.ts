import type { BasicsForm, FieldErrorCode, ProfileForm, ProfileQuestion } from "./types";

const e164 = /^\+[1-9][0-9]{7,14}$/;
const MIN_AGE = 18;
const MAX_AGE = 120;

/** yyyy-mm-dd in local time, the format of <input type="date">. */
function isoDate(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/**
 * The birth dates the date picker offers: only people who are 18 or older
 * today (max) and at most 120 (min). Validation still checks typed dates.
 */
export function birthDateBounds(today: Date): { min: string; max: string } {
  const yearsAgo = (years: number) => {
    const d = new Date(today);
    d.setFullYear(d.getFullYear() - years);
    return d;
  };
  return { min: isoDate(yearsAgo(MAX_AGE)), max: isoDate(yearsAgo(MIN_AGE)) };
}

/**
 * Turns what people type into E.164. Brazilian numbers without the country
 * code ("(11) 91234-5678") get +55. Returns null when it cannot be valid.
 */
export function normalizePhone(input: string): string | null {
  const trimmed = input.trim();
  const digits = trimmed.replace(/\D/g, "");
  let candidate: string;
  if (trimmed.startsWith("+")) {
    candidate = `+${digits}`;
  } else if (digits.length === 10 || digits.length === 11) {
    candidate = `+55${digits}`;
  } else if (digits.startsWith("55") && (digits.length === 12 || digits.length === 13)) {
    candidate = `+${digits}`;
  } else {
    return null;
  }
  return e164.test(candidate) ? candidate : null;
}

export function isEmail(value: string): boolean {
  return /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(value.trim());
}

export function ageOn(birthDate: string, today: Date): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(birthDate);
  if (!m) return null;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  let age = today.getFullYear() - y;
  const beforeBirthday =
    today.getMonth() + 1 < mo || (today.getMonth() + 1 === mo && today.getDate() < d);
  if (beforeBirthday) age--;
  return age;
}

export type BasicsField =
  "firstName" | "email" | "phone" | "citySlug" | "birthDate" | "availability";
export type BasicsErrors = Partial<Record<BasicsField, FieldErrorCode>>;

export function validateBasics(form: BasicsForm, today: Date): BasicsErrors {
  const errors: BasicsErrors = {};
  const name = form.firstName.trim();
  if (!name) errors.firstName = "required";
  else if (name.length > 80) errors.firstName = "too_long";

  if (form.contactKind === "email") {
    if (!form.email.trim()) errors.email = "required";
    else if (!isEmail(form.email)) errors.email = "invalid";
  } else {
    if (!form.phone.trim()) errors.phone = "required";
    else if (!normalizePhone(form.phone)) errors.phone = "invalid";
  }

  if (!form.citySlug) errors.citySlug = "required";

  const age = ageOn(form.birthDate, today);
  if (!form.birthDate) errors.birthDate = "required";
  else if (age === null || age < 0 || age > MAX_AGE) errors.birthDate = "invalid";
  else if (age < MIN_AGE) errors.birthDate = "too_young";

  if (form.availability.length === 0) errors.availability = "required";
  return errors;
}

export type ProfileErrors = Record<string, FieldErrorCode>;

export function validateProfile(form: ProfileForm, questions: ProfileQuestion[]): ProfileErrors {
  const errors: ProfileErrors = {};
  for (const q of questions) {
    const values = form.answers[q.key] ?? [];
    if (values.length === 0) errors[`answers.${q.key}`] = "required";
    else if (q.maxChoices !== undefined && values.length > q.maxChoices) {
      errors[`answers.${q.key}`] = "too_many";
    }
  }
  if (!form.acceptTerms) errors.acceptTerms = "must_accept";
  return errors;
}

/** Picks the text for the current language, falling back to pt-BR. */
export function localized(text: Record<string, string>, language: string): string {
  return text[language] ?? text["pt-BR"] ?? Object.values(text)[0] ?? "";
}
