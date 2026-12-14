import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";

/** A twenty-sided die: the light RPG motif of the brand (docs/ux-guidelines.md, section 5). */
export function DieIcon({ className = "size-7" }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      <path d="M16 2.5 28 9.5v13L16 29.5 4 22.5v-13Z" fill="var(--brand)" />
      <path d="M16 8 23.5 21h-15Z" fill="var(--brand-soft)" opacity="0.95" />
      <path
        d="M16 2.5 16 8M28 9.5 23.5 21M4 9.5 8.5 21M16 29.5 23.5 21M16 29.5 8.5 21M4 9.5 16 8l12 1.5"
        stroke="var(--brand-soft)"
        strokeWidth="1.1"
        fill="none"
        opacity="0.7"
      />
      <text
        x="16"
        y="18.6"
        textAnchor="middle"
        fontSize="6.5"
        fontWeight="800"
        fill="var(--brand)"
        fontFamily="ui-sans-serif, system-ui"
      >
        20
      </text>
    </svg>
  );
}

/** Wordmark that leads home; the name comes from i18n (brand.name). */
export function Brand() {
  const { t } = useTranslation();
  return (
    <Link to="/" className="inline-flex items-center gap-2 text-lg font-extrabold text-ink">
      <DieIcon />
      <span>{t("brand.name")}</span>
    </Link>
  );
}
