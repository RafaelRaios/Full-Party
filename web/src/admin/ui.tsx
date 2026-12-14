import { useState, type ReactNode } from "react";

/** White rounded card, the building block of every admin section. */
export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <div className={`rounded-3xl border border-line bg-surface p-4 shadow-sm sm:p-5 ${className}`}>
      {children}
    </div>
  );
}

export function SectionTitle({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <h2 className="text-lg font-extrabold text-ink">{children}</h2>
      {action}
    </div>
  );
}

const tints = {
  brand: "bg-brand-soft",
  rose: "bg-rose-soft",
  sun: "bg-sun-soft",
  sky: "bg-sky-soft",
  accent: "bg-accent-soft",
} as const;

export type Tint = keyof typeof tints;

/** One big number with its label, such as "38 cadastros". */
export function Stat({
  label,
  value,
  note,
  tint,
}: {
  label: string;
  value: ReactNode;
  note?: string;
  tint: Tint;
}) {
  return (
    <div className={`flex flex-col gap-1 rounded-3xl p-4 ${tints[tint]}`}>
      <span className="text-sm font-semibold text-muted">{label}</span>
      <span className="text-3xl font-black text-ink tabular-nums">{value}</span>
      {note && <span className="text-xs text-muted">{note}</span>}
    </div>
  );
}

/** Horizontal bar for a share of a total; the label stays readable without colour. */
export function Bar({ label, value, max }: { label: string; value: number; max: number }) {
  const width = max > 0 ? Math.max(4, Math.round((value / max) * 100)) : 0;
  return (
    <div className="flex flex-col gap-1">
      <div className="flex justify-between gap-2 text-sm">
        <span className="font-semibold text-ink">{label}</span>
        <span className="text-muted tabular-nums">{value}</span>
      </div>
      <div className="h-2.5 overflow-hidden rounded-full bg-raised">
        <div className="h-full rounded-full bg-brand" style={{ width: `${width}%` }} />
      </div>
    </div>
  );
}

/** How full an event is: a bar plus "14 de 24 vagas". */
export function Spots({
  bookings,
  capacity,
  label,
}: {
  bookings: number;
  capacity: number;
  label: string;
}) {
  const pct = capacity > 0 ? Math.min(100, Math.round((bookings / capacity) * 100)) : 0;
  return (
    <div className="flex flex-col gap-1">
      <div
        className="h-2.5 overflow-hidden rounded-full bg-raised"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={capacity}
        aria-valuenow={bookings}
        aria-label={label}
      >
        <div className="h-full rounded-full bg-accent" style={{ width: `${pct}%` }} />
      </div>
      <span className="text-sm text-muted">{label}</span>
    </div>
  );
}

const badgeTones = {
  neutral: "bg-raised text-muted",
  good: "bg-accent-soft text-accent",
  warm: "bg-brand-soft text-brand",
  sun: "bg-sun-soft text-ink",
  bad: "bg-rose-soft text-danger",
} as const;

export type BadgeTone = keyof typeof badgeTones;

export function Badge({ children, tone = "neutral" }: { children: ReactNode; tone?: BadgeTone }) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-bold whitespace-nowrap ${badgeTones[tone]}`}
    >
      {children}
    </span>
  );
}

/** Friendly empty state instead of a lone grey sentence. */
export function Empty({ children }: { children: ReactNode }) {
  return (
    <p className="rounded-3xl border-2 border-dashed border-line px-4 py-6 text-center text-muted">
      {children}
    </p>
  );
}

/**
 * A form tucked behind a button, so lists come first and the admin opens the
 * form only when adding something.
 */
export function AddDisclosure({
  label,
  closeLabel,
  children,
}: {
  label: string;
  closeLabel: string;
  children: (close: () => void) => ReactNode;
}) {
  const [open, setOpen] = useState(false);
  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex min-h-11 items-center justify-center gap-2 self-start rounded-full border-2 border-dashed border-brand/50 px-5 py-2 font-bold text-brand hover:bg-brand-soft"
      >
        <span aria-hidden="true">+</span> {label}
      </button>
    );
  }
  return (
    <Card className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-lg font-extrabold text-ink">{label}</h3>
        <button
          type="button"
          onClick={() => setOpen(false)}
          className="rounded-full px-3 py-1 text-sm font-semibold text-muted hover:bg-raised"
        >
          {closeLabel}
        </button>
      </div>
      {children(() => setOpen(false))}
    </Card>
  );
}

export function Loading({ children }: { children: ReactNode }) {
  return (
    <div className="flex flex-col gap-3" aria-busy="true">
      <span className="sr-only">{children}</span>
      {[0, 1, 2].map((i) => (
        <div key={i} className="h-20 animate-pulse rounded-3xl bg-raised" />
      ))}
    </div>
  );
}
