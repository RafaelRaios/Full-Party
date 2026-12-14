import type { ReactNode } from "react";

interface FieldProps {
  id: string;
  label: string;
  error?: string;
  hint?: string;
  children: ReactNode;
}

/** Label, control, hint and error message, linked for screen readers. */
export function Field({ id, label, error, hint, children }: FieldProps) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-semibold text-ink">
        {label}
      </label>
      {children}
      {hint && !error && <p className="text-sm text-muted">{hint}</p>}
      {error && (
        <p id={`${id}-error`} role="alert" className="text-sm font-medium text-danger">
          {error}
        </p>
      )}
    </div>
  );
}

// Inputs are 48 px tall: an easy thumb target (docs/ux-guidelines.md, section 2).
export const inputClass =
  "min-h-12 w-full rounded-2xl border border-line bg-surface px-4 py-3 text-base text-ink placeholder:text-muted/70 focus:border-brand focus:ring-4 focus:ring-brand/15 focus:outline-none aria-[invalid=true]:border-danger";

export function chipClass(selected: boolean): string {
  return [
    "min-h-11 rounded-full border-2 px-4 py-2 text-sm font-semibold transition-colors active:scale-[0.98]",
    selected
      ? "border-brand bg-brand text-brand-ink shadow-sm"
      : "border-line bg-surface text-ink hover:border-brand/60",
  ].join(" ");
}

export const primaryButton =
  "inline-flex min-h-12 flex-1 items-center justify-center gap-2 rounded-full bg-brand px-6 py-3 text-base font-bold text-brand-ink shadow-sm transition-colors hover:bg-brand-hover active:scale-[0.99] disabled:opacity-60";

export const secondaryButton =
  "inline-flex min-h-12 items-center justify-center rounded-full border-2 border-line bg-surface px-6 py-3 text-base font-bold text-ink hover:border-brand/60";
