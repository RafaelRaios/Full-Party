import { useState, type FormEvent, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { AvailabilityPicker } from "../components/AvailabilityPicker";
import { Brand } from "../components/Brand";
import { Field, chipClass, inputClass, primaryButton, secondaryButton } from "../components/Field";
import { CharacterSheet } from "../components/CharacterSheet";
import { QuestionField } from "../components/QuestionField";
import { isDemo } from "../demo/mode";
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
    if (Object.keys(errs).length === 0) {
      setStep("profile");
      window.scrollTo?.({ top: 0 });
    }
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
      <Shell step={step}>
        <p className="text-muted">{t("signup.loading")}</p>
      </Shell>
    );
  }
  if (cities.isError || questions.isError) {
    return (
      <Shell step={step}>
        <p role="alert" className="font-medium text-danger">
          {t("signup.loadError")}
        </p>
      </Shell>
    );
  }

  if (step === "done") {
    const name = basics.firstName.trim().split(" ")[0];
    return (
      <Shell step={step}>
        <div className="pop-in flex flex-col gap-2">
          <h1 className="text-3xl font-extrabold text-ink">{t("signup.doneTitle", { name })}</h1>
          {doneCity && (
            <p className="text-lg text-muted">
              {doneCity.waitlist
                ? t("signup.doneWaitlist", { city: doneCity.city.name })
                : t("signup.doneOpen", { city: doneCity.city.name })}
            </p>
          )}
        </div>

        <CharacterSheet name={name} questions={questions.data} answers={profile.answers} />

        <section className="flex flex-col gap-3">
          <h2 className="text-lg font-bold text-ink">{t("signup.doneNextTitle")}</h2>
          <ol className="flex flex-col gap-3">
            {(["signup.doneNext1", "signup.doneNext2", "signup.doneNext3"] as const).map(
              (key, i) => (
                <li key={key} className="flex items-start gap-3">
                  <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-accent-soft text-sm font-bold text-accent">
                    {i + 1}
                  </span>
                  <span className="pt-0.5 text-ink">{t(key)}</span>
                </li>
              ),
            )}
          </ol>
        </section>

        <div className="flex flex-col gap-3">
          {isDemo && (
            <Link to="/encontro" className={primaryButton}>
              {t("signup.doneDemoCta")}
            </Link>
          )}
          <Link to="/" className={secondaryButton}>
            {t("signup.backHome")}
          </Link>
        </div>
      </Shell>
    );
  }

  if (step === "basics") {
    const e = basicsErrors;
    return (
      <Shell step={step}>
        <div className="flex flex-col gap-1">
          <h1 className="text-3xl font-extrabold text-ink">{t("signup.basicsTitle")}</h1>
          <p className="text-muted">{t("signup.basicsIntro")}</p>
        </div>
        <form noValidate onSubmit={submitBasics} className="flex flex-col gap-6">
          <Field
            id="firstName"
            label={t("signup.firstName")}
            hint={t("signup.firstNameHint")}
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
            <span className="text-sm font-semibold text-ink">{t("signup.contact")}</span>
            <div role="radiogroup" aria-label={t("signup.contact")} className="flex gap-2">
              {(["email", "phone"] as const).map((kind) => (
                <button
                  key={kind}
                  type="button"
                  role="radio"
                  aria-checked={basics.contactKind === kind}
                  className={chipClass(basics.contactKind === kind) + " flex-1"}
                  onClick={() => setBasics({ ...basics, contactKind: kind })}
                >
                  {kind === "email" ? t("signup.contactEmail") : t("signup.contactPhone")}
                </button>
              ))}
            </div>
          </div>
          {basics.contactKind === "email" ? (
            <Field
              id="email"
              label={t("signup.email")}
              hint={t("signup.privacyNote")}
              error={message("email", e.email)}
            >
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
            <Field
              id="phone"
              label={t("signup.phone")}
              hint={t("signup.privacyNote")}
              error={message("phone", e.phone)}
            >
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
            hint={t("signup.birthDateHint")}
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
            <span className="text-sm font-semibold text-ink">{t("signup.availability")}</span>
            <p className="text-sm text-muted">{t("signup.availabilityHint")}</p>
            <AvailabilityPicker
              value={basics.availability}
              invalid={Boolean(e.availability)}
              onChange={(availability) => setBasics({ ...basics, availability })}
            />
            {e.availability && (
              <p id="availability-error" role="alert" className="text-sm font-medium text-danger">
                {message("availability", e.availability)}
              </p>
            )}
          </div>

          <ActionBar>
            <button type="submit" className={primaryButton}>
              {t("signup.next")}
            </button>
          </ActionBar>
        </form>
      </Shell>
    );
  }

  const e = profileErrors;
  return (
    <Shell step={step}>
      <div className="flex flex-col gap-1">
        <h1 className="text-3xl font-extrabold text-ink">{t("signup.profileTitle")}</h1>
        <p className="text-muted">{t("signup.profileIntro")}</p>
      </div>
      <form noValidate onSubmit={submitProfile} className="flex flex-col gap-4">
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

        <div className="mt-2">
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
        </div>

        <div className="flex flex-col gap-1.5">
          <label className="flex min-h-11 items-start gap-3 rounded-2xl bg-raised/60 p-3 text-sm text-ink">
            <input
              type="checkbox"
              className="mt-0.5 size-5 shrink-0 accent-[var(--brand)]"
              aria-invalid={Boolean(e.acceptTerms)}
              checked={profile.acceptTerms}
              onChange={(ev) => setProfile({ ...profile, acceptTerms: ev.target.checked })}
            />
            {t("signup.acceptTerms")}
          </label>
          {e.acceptTerms && (
            <p role="alert" className="text-sm font-medium text-danger">
              {message("acceptTerms", e.acceptTerms)}
            </p>
          )}
        </div>

        {signup.error && signup.error.kind !== "invalid" && (
          <p role="alert" className="font-medium text-danger">
            {signup.error.kind === "contact_taken"
              ? t("signup.contactTaken")
              : t("signup.genericError")}
          </p>
        )}

        <ActionBar>
          <button type="button" className={secondaryButton} onClick={() => setStep("basics")}>
            {t("signup.back")}
          </button>
          <button type="submit" className={primaryButton} disabled={signup.isPending}>
            {signup.isPending ? t("signup.submitting") : t("signup.submit")}
          </button>
        </ActionBar>
      </form>
    </Shell>
  );
}

// The bar starts partly filled: choosing to join already counts (endowed progress,
// docs/ux-guidelines.md, section 3).
const progress: Record<Step, number> = { basics: 34, profile: 70, done: 100 };
const stepLabel: Record<Step, MessageKey> = {
  basics: "signup.stepBasics",
  profile: "signup.stepProfile",
  done: "signup.stepDone",
};

function Shell({ step, children }: { step: Step; children: ReactNode }) {
  const { t } = useTranslation();
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col gap-6 px-5 pt-4 pb-10">
      <header className="flex flex-col gap-3">
        <Brand />
        <div className="flex flex-col gap-1.5">
          <p className="text-xs font-bold tracking-wide text-brand uppercase">
            {t(stepLabel[step])}
          </p>
          <div
            role="progressbar"
            aria-label={t("signup.progressLabel")}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={progress[step]}
            className="h-2 overflow-hidden rounded-full bg-raised"
          >
            <div
              className="h-full rounded-full bg-brand transition-[width] duration-500"
              style={{ width: `${progress[step]}%` }}
            />
          </div>
        </div>
      </header>
      {children}
    </main>
  );
}

/** The step's actions, pinned within thumb reach at the bottom of small screens. */
function ActionBar({ children }: { children: ReactNode }) {
  return (
    <div className="sticky bottom-0 -mx-5 mt-2 flex gap-3 bg-gradient-to-t from-canvas from-70% to-transparent px-5 pt-6 pb-[max(1rem,env(safe-area-inset-bottom))]">
      {children}
    </div>
  );
}
