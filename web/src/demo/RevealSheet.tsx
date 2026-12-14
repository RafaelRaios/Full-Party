import { useEffect, useRef, useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { chipClass, inputClass, primaryButton, secondaryButton } from "../components/Field";
import { formatPartyDate, formatPartyTime, formatPrice } from "./PartyCard";
import type { Party } from "./party";

type Step = "account" | "email" | "pay" | "paying";
type Method = "pix" | "card" | "credit";

interface Props {
  party: Party;
  onClose: () => void;
  onRevealed: () => void;
}

/**
 * The ask at the reveal (docs/ux-guidelines.md, 1b): finish the account, then
 * pay. Everything here is simulated: no Google sign-in, no e-mail, no charge.
 */
export function RevealSheet({ party, onClose, onRevealed }: Props) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language;
  const [step, setStep] = useState<Step>("account");
  const [email, setEmail] = useState("");
  const [method, setMethod] = useState<Method>("pix");
  const dialog = useRef<HTMLDivElement>(null);

  useEffect(() => {
    dialog.current?.querySelector<HTMLElement>("button, input")?.focus();
  }, [step]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const price = formatPrice(party.priceCents, party.currency, lang);

  const pay = () => {
    setStep("paying");
    window.setTimeout(onRevealed, 900);
  };

  const sendLink = (e: FormEvent) => {
    e.preventDefault();
    if (email.includes("@")) setStep("pay");
  };

  return (
    <div className="fixed inset-0 z-30 flex items-end justify-center sm:items-center">
      <button
        type="button"
        aria-label={t("reveal.close")}
        className="absolute inset-0 bg-ink/45 backdrop-blur-[2px]"
        onClick={onClose}
      />
      <div
        ref={dialog}
        role="dialog"
        aria-modal="true"
        aria-labelledby="reveal-title"
        className="pop-in relative flex max-h-[92dvh] w-full max-w-md flex-col gap-5 overflow-y-auto rounded-t-[2rem] bg-surface p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] shadow-2xl sm:rounded-[2rem]"
      >
        <span aria-hidden="true" className="mx-auto h-1.5 w-12 rounded-full bg-line sm:hidden" />
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-extrabold tracking-wide text-brand uppercase">
              {step === "pay" || step === "paying" ? t("reveal.step2") : t("reveal.step1")}
            </p>
            <h2 id="reveal-title" className="mt-1 text-2xl font-black text-ink">
              {step === "pay" || step === "paying" ? t("reveal.payTitle") : t("reveal.title")}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex size-10 shrink-0 items-center justify-center rounded-full bg-raised text-lg font-bold text-muted"
            aria-label={t("reveal.close")}
          >
            ×
          </button>
        </div>

        {step === "account" && (
          <>
            <p className="text-muted">{t("reveal.accountIntro")}</p>
            <div className="flex flex-col gap-3">
              <button
                type="button"
                className={secondaryButton + " gap-3"}
                onClick={() => setStep("pay")}
              >
                <svg viewBox="0 0 24 24" className="size-5" aria-hidden="true">
                  <circle
                    cx="12"
                    cy="12"
                    r="10"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.2"
                  />
                  <path
                    d="M12 12h6"
                    stroke="currentColor"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                  />
                </svg>
                {t("reveal.google")}
              </button>
              <button type="button" className={secondaryButton} onClick={() => setStep("email")}>
                {t("reveal.email")}
              </button>
            </div>
            <p className="text-sm text-muted">{t("reveal.accountNote")}</p>
          </>
        )}

        {step === "email" && (
          <form onSubmit={sendLink} className="flex flex-col gap-3">
            <label htmlFor="reveal-email" className="text-sm font-bold text-ink">
              {t("signup.email")}
            </label>
            <input
              id="reveal-email"
              type="email"
              inputMode="email"
              autoComplete="email"
              className={inputClass}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
            <p className="text-sm text-muted">{t("reveal.emailNote")}</p>
            <button type="submit" className={primaryButton}>
              {t("reveal.sendLink")}
            </button>
          </form>
        )}

        {(step === "pay" || step === "paying") && (
          <>
            <div className="flex items-center justify-between gap-3 rounded-3xl bg-raised p-4">
              <div>
                <p className="font-extrabold text-ink">
                  {formatPartyDate(party.startsAt, party.timezone, lang)} ·{" "}
                  {formatPartyTime(party.startsAt, party.timezone, lang)}
                </p>
                <p className="text-sm text-muted">
                  {t("reveal.summary", { count: party.members.length, area: party.neighborhood })}
                </p>
              </div>
              <p className="text-xl font-black text-ink">{price}</p>
            </div>
            <div
              role="radiogroup"
              aria-label={t("reveal.methodLabel")}
              className="flex flex-wrap gap-2"
            >
              {(["pix", "card", "credit"] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  role="radio"
                  aria-checked={method === m}
                  className={chipClass(method === m)}
                  onClick={() => setMethod(m)}
                >
                  {t(`reveal.methods.${m}`)}
                </button>
              ))}
            </div>
            <p className="text-sm text-muted">{t("reveal.payNote")}</p>
            <button
              type="button"
              className={primaryButton}
              disabled={step === "paying"}
              onClick={pay}
            >
              {step === "paying" ? t("reveal.paying") : t("reveal.pay", { price })}
            </button>
          </>
        )}

        <p className="rounded-2xl bg-sun-soft px-3 py-2 text-center text-xs font-semibold text-ink">
          {t("reveal.demoNote")}
        </p>
      </div>
    </div>
  );
}
