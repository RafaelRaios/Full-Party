import { useTranslation } from "react-i18next";
import type { ProfileQuestion } from "../signup/types";
import { localized } from "../signup/validation";
import { DieIcon } from "./Brand";
import { partyTitle, sheetRows } from "./partyTitle";

interface Props {
  name: string;
  questions: ProfileQuestion[];
  answers: Record<string, string[]>;
}

/**
 * The signup answers shown back as a character sheet: the reward at the end of
 * the form, built from the person's own information (docs/ux-guidelines.md, 3 and 5).
 */
export function CharacterSheet({ name, questions, answers }: Props) {
  const { t, i18n } = useTranslation();
  const rows = questions.filter((q) => (answers[q.key] ?? []).length > 0);

  return (
    <section
      aria-labelledby="sheet-title"
      className="pop-in relative overflow-hidden rounded-3xl border border-line bg-surface p-5 shadow-sm"
    >
      <DieIcon className="absolute -top-3 -right-3 size-20 opacity-10" />
      <p className="text-xs font-bold tracking-wide text-accent uppercase">{t("sheet.label")}</p>
      <div className="mt-2 flex items-center gap-3">
        <span className="flex size-12 items-center justify-center rounded-2xl bg-brand text-xl font-extrabold text-brand-ink">
          {name.slice(0, 1).toUpperCase()}
        </span>
        <div>
          <h2 id="sheet-title" className="text-xl font-extrabold text-ink">
            {name}
          </h2>
          <p className="text-sm font-semibold text-brand">{t(partyTitle(answers.game_styles))}</p>
        </div>
      </div>
      <dl className="mt-4 flex flex-col gap-3">
        {rows.map((q) => (
          <div key={q.key} className="flex flex-col gap-1">
            <dt className="text-xs font-semibold text-muted">
              {sheetRows[q.key] ? t(sheetRows[q.key]) : localized(q.prompt, i18n.language)}
            </dt>
            <dd className="flex flex-wrap gap-1.5">
              {(answers[q.key] ?? []).map((value) => {
                const option = q.options.find((o) => o.value === value);
                return (
                  <span
                    key={value}
                    className="rounded-full bg-brand-soft px-2.5 py-1 text-sm font-medium text-ink"
                  >
                    {option ? localized(option.label, i18n.language) : value}
                  </span>
                );
              })}
            </dd>
          </div>
        ))}
      </dl>
      <p className="mt-4 text-sm text-muted">{t("sheet.hint")}</p>
    </section>
  );
}
