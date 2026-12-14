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
      <label htmlFor={id} className="text-sm font-medium text-slate-200">
        {label}
      </label>
      {children}
      {hint && !error && <p className="text-xs text-slate-400">{hint}</p>}
      {error && (
        <p id={`${id}-error`} role="alert" className="text-sm text-rose-300">
          {error}
        </p>
      )}
    </div>
  );
}

export const inputClass =
  "w-full rounded-xl border border-slate-600 bg-slate-800 px-3 py-2.5 text-base text-slate-100 placeholder:text-slate-500 focus:border-amber-400 focus:outline-none aria-[invalid=true]:border-rose-400";

export function chipClass(selected: boolean): string {
  return [
    "rounded-full border px-3 py-2 text-sm transition-colors",
    selected
      ? "border-amber-400 bg-amber-400 font-medium text-slate-900"
      : "border-slate-600 bg-slate-800 text-slate-200 hover:border-slate-400",
  ].join(" ");
}
