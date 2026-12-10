import { useState, type FormEvent, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { AvailabilityPicker } from "../components/AvailabilityPicker";
import { Field, inputClass, chipClass } from "../components/Field";
import { QuestionField } from "../components/QuestionField";
import type { MessageKey } from "../i18n/keys";
import { useCities, useSignup, useSignupQuestions } from "../signup/api";
import {
  acquisitionChannels,
  type BasicsForm,
  type City,
  type FieldErrorCode,
  type ProfileForm,
  type SignupRequest,
  type TimeBand,
} from "../signup/types";
import {
  normalizePhone,
  validateBasics,
  validateProfile,
  type BasicsErrors,
  type ProfileErrors,
} from "../signup/validation";

type Step = "basics" | "profile" | "done";

const emptyBasics: BasicsForm = {
  firstName: "",
  contactKind: "email",
  email: "",
  phone: "",
  citySlug: "",
  birthDate: "",
  availability: [],
};

const emptyProfile: ProfileForm = { answers: {}, acquisitionChannel: "", acceptTerms: false };

const basicsFields = new Set([
  "firstName",
  "email",
  "phone",
  "contact",
  "citySlug",
  "birthDate",
  "availability",
]);

export function SignupPage() {
  const { t, i18n } = useTranslation();
  const cities = useCities();
  const questions = useSignupQuestions();
  const signup = useSignup();

  const [step, setStep] = useState<Step>("basics");
  const [basics, setBasics] = useState(emptyBasics);
  const [profile, setProfile] = useState(emptyProfile);
  const [basicsErrors, setBasicsErrors] = useState<BasicsErrors>({});
  const [profileErrors, setProfileErrors] = useState<ProfileErrors>({});
  const [doneCity, setDoneCity] = useState<{ city: City; waitlist: boolean } | null>(null);

  const message = (field: string, code: FieldErrorCode | undefined): string | undefined => {
    if (!code) return undefined;
    if (code === "invalid" && field === "email") return t("errors.invalidEmail");
    if (code === "invalid" && field === "phone") return t("errors.invalidPhone");
    return t(`errors.${code}` satisfies MessageKey);
  };

  const today = () => new Date();

  const submitBasics = (e: FormEvent) => {
    e.preventDefault();
    const errs = validateBasics(basics, today());
    setBasicsErrors(errs);
    if (Object.keys(errs).length === 0) setStep("profile");
  };

  const submitProfile = (e: FormEvent) => {
    e.preventDefault();
    const qs = questions.data ?? [];
    const errs = validateProfile(profile, qs);
    setProfileErrors(errs);
    if (Object.keys(errs).length > 0) return;

    const body: SignupRequest = {
      firstName: basics.firstName.trim(),
      citySlug: basics.citySlug,
      birthDate: basics.birthDate,
      availability: basics.availability.map((slot) => {
        const [weekday, timeBand] = slot.split(":");
        return { weekday: Number(weekday), timeBand: timeBand as TimeBand };
      }),
      answers: qs.map((q) => ({ key: q.key, values: profile.answers[q.key] ?? [] })),
      locale: i18n.language === "en-US" ? "en-US" : "pt-BR",
      acceptTerms: profile.acceptTerms,
    };
    if (basics.contactKind === "email") body.email = basics.email.trim();
    else body.phone = normalizePhone(basics.phone) ?? basics.phone;
    if (profile.acquisitionChannel) body.acquisitionChannel = profile.acquisitionChannel;

    signup.mutate(body, {
      onSuccess: (res) => {
        const city = (cities.data ?? []).find((c) => c.slug === basics.citySlug);
        if (city) setDoneCity({ city, waitlist: res.cityStatus === "planned" });
        setStep("done");
      },
      onError: (err) => {
        if (err.kind !== "invalid") return;
        // Server-side field errors: show them where they belong.
        const back: BasicsErrors = {};
        const prof: ProfileErrors = {};
        for (const fe of err.fieldErrors) {
          if (basicsFields.has(fe.field)) {
            const field = fe.field === "contact" ? basics.contactKind : fe.field;
            back[field as keyof BasicsErrors] = fe.code;
          } else {
            prof[fe.field] = fe.code;
          }
        }
        setProfileErrors(prof);
        if (Object.keys(back).length > 0) {
          setBasicsErrors(back);
          setStep("basics");
        }
      },
    });
  };

  if (cities.isPending || questions.isPending) {
    return (
      <Shell>
        <p className="text-slate-300">{t("signup.loading")}</p>
      </Shell>
    );
  }
  if (cities.isError || questions.isError) {
    return (
      <Shell>
        <p role="alert" className="text-rose-300">
          {t("signup.loadError")}
        </p>
      </Shell>
    );
  }

  if (step === "done") {
    const name = basics.firstName.trim().split(" ")[0];
    return (
      <Shell>
        <h1 className="text-2xl font-semibold text-white">{t("signup.doneTitle", { name })}</h1>
        {doneCity && (
          <p className="text-slate-300">
            {doneCity.waitlist
              ? t("signup.doneWaitlist", { city: doneCity.city.name })
              : t("signup.doneOpen", { city: doneCity.city.name })}
          </p>
        )}
      </Shell>
    );
  }

  if (step === "basics") {
    const e = basicsErrors;
    return (
      <Shell>
        <p className="text-xs tracking-wide text-amber-300 uppercase">{t("signup.stepBasics")}</p>
        <h1 className="text-2xl font-semibold text-white">{t("signup.basicsTitle")}</h1>
        <form noValidate onSubmit={submitBasics} className="flex flex-col gap-5">
          <Field
            id="firstName"
            label={t("signup.firstName")}
            error={message("firstName", e.firstName)}
          >
            <input
              id="firstName"
              autoComplete="given-name"
              className={inputClass}
              aria-invalid={Boolean(e.firstName)}
              value={basics.firstName}
              onChange={(ev) => setBasics({ ...basics, firstName: ev.target.value })}
            />
          </Field>

          <div className="flex flex-col gap-2">
            <span className="text-sm font-medium text-slate-200">{t("signup.contact")}</span>
            <div role="radiogroup" aria-label={t("signup.contact")} className="flex gap-2">
              {(["email", "phone"] as const).map((kind) => (
                <button
                  key={kind}
                  type="button"
                  role="radio"
                  aria-checked={basics.contactKind === kind}
                  className={chipClass(basics.contactKind === kind)}
                  onClick={() => setBasics({ ...basics, contactKind: kind })}
                >
                  {kind === "email" ? t("signup.contactEmail") : t("signup.contactPhone")}
                </button>
              ))}
            </div>
          </div>
          {basics.contactKind === "email" ? (
            <Field id="email" label={t("signup.email")} error={message("email", e.email)}>
              <input
                id="email"
                type="email"
                inputMode="email"
                autoComplete="email"
                className={inputClass}
                aria-invalid={Boolean(e.email)}
                value={basics.email}
                onChange={(ev) => setBasics({ ...basics, email: ev.target.value })}
              />
            </Field>
          ) : (
            <Field id="phone" label={t("signup.phone")} error={message("phone", e.phone)}>
              <input
                id="phone"
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                placeholder="(11) 91234-5678"
                className={inputClass}
                aria-invalid={Boolean(e.phone)}
                value={basics.phone}
                onChange={(ev) => setBasics({ ...basics, phone: ev.target.value })}
              />
            </Field>
          )}

          <Field id="citySlug" label={t("signup.city")} error={message("citySlug", e.citySlug)}>
            <select
              id="citySlug"
              className={inputClass}
              aria-invalid={Boolean(e.citySlug)}
              value={basics.citySlug}
              onChange={(ev) => setBasics({ ...basics, citySlug: ev.target.value })}
            >
              <option value="">{t("signup.cityPlaceholder")}</option>
              {cities.data.map((c) => (
                <option key={c.slug} value={c.slug}>
                  {c.status === "planned" ? t("signup.cityWaitlist", { name: c.name }) : c.name}
                </option>
              ))}
            </select>
          </Field>

          <Field
            id="birthDate"
            label={t("signup.birthDate")}
            error={message("birthDate", e.birthDate)}
          >
            <input
              id="birthDate"
              type="date"
              autoComplete="bday"
              className={inputClass}
              aria-invalid={Boolean(e.birthDate)}
              value={basics.birthDate}
              onChange={(ev) => setBasics({ ...basics, birthDate: ev.target.value })}
            />
          </Field>

          <div className="flex flex-col gap-2">
            <span className="text-sm font-medium text-slate-200">{t("signup.availability")}</span>
            <p className="text-xs text-slate-400">{t("signup.availabilityHint")}</p>
            <AvailabilityPicker
              value={basics.availability}
              invalid={Boolean(e.availability)}
              onChange={(availability) => setBasics({ ...basics, availability })}
            />
            {e.availability && (
              <p id="availability-error" role="alert" className="text-sm text-rose-300">
                {message("availability", e.availability)}
              </p>
            )}
          </div>

          <button type="submit" className={primaryButton}>
            {t("signup.next")}
          </button>
        </form>
      </Shell>
    );
  }

  const e = profileErrors;
  return (
    <Shell>
      <p className="text-xs tracking-wide text-amber-300 uppercase">{t("signup.stepProfile")}</p>
      <h1 className="text-2xl font-semibold text-white">{t("signup.profileTitle")}</h1>
      <p className="text-slate-300">{t("signup.profileIntro")}</p>
      <form noValidate onSubmit={submitProfile} className="flex flex-col gap-7">
        {questions.data.map((q) => (
          <QuestionField
            key={q.key}
            question={q}
            value={profile.answers[q.key] ?? []}
            error={message(`answers.${q.key}`, e[`answers.${q.key}`])}
            onChange={(values) =>
              setProfile({ ...profile, answers: { ...profile.answers, [q.key]: values } })
            }
          />
        ))}

        <Field id="acquisitionChannel" label={t("signup.acquisition")}>
          <select
            id="acquisitionChannel"
            className={inputClass}
            value={profile.acquisitionChannel}
            onChange={(ev) =>
              setProfile({
                ...profile,
                acquisitionChannel: ev.target.value as ProfileForm["acquisitionChannel"],
              })
            }
          >
            <option value="">{t("signup.acquisitionNone")}</option>
            {acquisitionChannels.map((c) => (
              <option key={c} value={c}>
                {t(`channel.${c}` satisfies MessageKey)}
              </option>
            ))}
          </select>
        </Field>

        <div className="flex flex-col gap-1.5">
          <label className="flex items-start gap-3 text-sm text-slate-200">
            <input
              type="checkbox"
              className="mt-0.5 size-5 accent-amber-400"
              aria-invalid={Boolean(e.acceptTerms)}
              checked={profile.acceptTerms}
              onChange={(ev) => setProfile({ ...profile, acceptTerms: ev.target.checked })}
            />
            {t("signup.acceptTerms")}
          </label>
          {e.acceptTerms && (
            <p role="alert" className="text-sm text-rose-300">
              {message("acceptTerms", e.acceptTerms)}
            </p>
          )}
        </div>

        {signup.error && signup.error.kind !== "invalid" && (
          <p role="alert" className="text-rose-300">
            {signup.error.kind === "contact_taken"
              ? t("signup.contactTaken")
              : t("signup.genericError")}
          </p>
        )}

        <div className="flex gap-3">
          <button type="button" className={secondaryButton} onClick={() => setStep("basics")}>
            {t("signup.back")}
          </button>
          <button type="submit" className={primaryButton} disabled={signup.isPending}>
            {signup.isPending ? t("signup.submitting") : t("signup.submit")}
          </button>
        </div>
      </form>
    </Shell>
  );
}

function Shell({ children }: { children: ReactNode }) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col gap-5 px-4 py-8">{children}</main>
  );
}

const primaryButton =
  "flex-1 rounded-xl bg-amber-400 px-4 py-3 text-base font-semibold text-slate-900 hover:bg-amber-300 disabled:opacity-60";
const secondaryButton =
  "rounded-xl border border-slate-600 px-4 py-3 text-base text-slate-200 hover:border-slate-400";
