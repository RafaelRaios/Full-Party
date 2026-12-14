import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";

/** Shown on every demo page, so nobody takes the made-up data for real. */
export function DemoBanner() {
  const { t } = useTranslation();
  return (
    <div
      role="note"
      className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 bg-amber-400 px-4 py-2 text-center text-sm text-slate-900"
    >
      <span>{t("demo.banner")}</span>
      <Link to="/admin" className="font-semibold underline">
        {t("demo.admin")}
      </Link>
    </div>
  );
}
