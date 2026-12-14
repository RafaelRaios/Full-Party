import { useTranslation } from "react-i18next";
import { NavLink } from "react-router-dom";

const linkClass = ({ isActive }: { isActive: boolean }) =>
  [
    "rounded-full px-3 py-1.5 text-xs font-bold whitespace-nowrap",
    isActive ? "bg-white text-slate-900" : "text-white/90 hover:bg-white/10",
  ].join(" ");

/**
 * Slim bar on every demo page: says the data is made up and jumps between the
 * three views worth presenting. One line on a phone, so it never hides the page.
 */
export function DemoBanner() {
  const { t } = useTranslation();
  return (
    <div
      role="note"
      className="sticky top-0 z-20 flex items-center justify-between gap-2 bg-slate-900 px-3 py-1.5 text-white"
    >
      <span className="truncate text-xs" title={t("demo.reset")}>
        <span className="mr-1.5 rounded bg-gold px-1.5 py-0.5 font-bold text-slate-900">DEMO</span>
        <span className="hidden sm:inline">
          {t("demo.banner")} · {t("demo.reset")}
        </span>
      </span>
      <nav className="flex items-center gap-1" aria-label={t("demo.banner")}>
        <NavLink to="/" end className={linkClass}>
          {t("party.back")}
        </NavLink>
        <NavLink to="/encontro" className={linkClass}>
          {t("demo.party")}
        </NavLink>
        <NavLink to="/admin" className={linkClass}>
          {t("demo.admin")}
        </NavLink>
      </nav>
    </div>
  );
}
