import { useTranslation } from "react-i18next";
import type { ProfileQuestion } from "../signup/types";
import { localized } from "../signup/validation";
import { chipClass } from "./Field";

interface Props {
  question: ProfileQuestion;
  value: string[];
  onChange: (next: string[]) => void;
  error?: string;
}

/** A tap-only question: single and scale pick one option, multi picks several. */
export function QuestionField({ question, value, onChange, error }: Props) {
  const { t, i18n } = useTranslation();
  const multi = question.answerType === "multi";
  const id = `q-${question.key}`;

  const pick = (option: string) => {
    if (!multi) {
      onChange([option]);
      return;
    }
    if (value.includes(option)) {
      onChange(value.filter((v) => v !== option));
    } else if (question.maxChoices === undefined || value.length < question.maxChoices) {
      onChange([...value, option]);
    }
  };

  return (
    <fieldset
      aria-describedby={error ? `${id}-error` : undefined}
      aria-invalid={Boolean(error)}
      className="flex flex-col gap-3 rounded-3xl border border-line bg-surface p-4 shadow-sm"
    >
      <legend className="float-left mb-3 w-full text-base font-semibold text-ink">
        {localized(question.prompt, i18n.language)}
        <span className="mt-0.5 block text-sm font-normal text-muted">
          {multi && question.maxChoices !== undefined
            ? t("signup.chooseUpTo", { count: question.maxChoices })
            : multi
              ? ""
              : t("signup.chooseOne")}
        </span>
      </legend>
      <div
        role={multi ? "group" : "radiogroup"}
        aria-label={localized(question.prompt, i18n.language)}
        className={
          "clear-left " +
          (question.answerType === "scale" ? "grid grid-cols-1 gap-2" : "flex flex-wrap gap-2")
        }
      >
        {question.options.map((option) => {
          const selected = value.includes(option.value);
          return (
            <button
              key={option.value}
              type="button"
              role={multi ? "checkbox" : "radio"}
              aria-checked={selected}
              className={
                chipClass(selected) + (question.answerType === "scale" ? " text-left" : "")
              }
              onClick={() => pick(option.value)}
            >
              {localized(option.label, i18n.language)}
            </button>
          );
        })}
      </div>
      {error && (
        <p id={`${id}-error`} role="alert" className="text-sm font-medium text-danger">
          {error}
        </p>
      )}
    </fieldset>
  );
}
