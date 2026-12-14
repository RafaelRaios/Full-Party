import { useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { AdminError, clearToken, readToken, saveToken, useAdminSignups } from "../admin/api";
import { EventsPanel } from "../admin/EventsPanel";
import { OverviewPanel } from "../admin/OverviewPanel";
import { SignupsPanel } from "../admin/SignupsPanel";
import { Card } from "../admin/ui";
import { VenuesPanel } from "../admin/VenuesPanel";
import { DieIcon } from "../components/Brand";
import { Field, inputClass, primaryButton } from "../components/Field";
import type { MessageKey } from "../i18n/keys";

type Tab = "overview" | "signups" | "venues" | "events";

const tabs: { id: Tab; label: MessageKey }[] = [
  { id: "overview", label: "admin.tabOverview" },
  { id: "signups", label: "admin.tabSignups" },
  { id: "events", label: "admin.tabEvents" },
  { id: "venues", label: "admin.tabVenues" },
];

function TokenForm({ onSubmit, notice }: { onSubmit: (token: string) => void; notice?: string }) {
  const { t } = useTranslation();
  const [value, setValue] = useState("");

  function submit(e: FormEvent) {
    e.preventDefault();
    if (value.trim()) onSubmit(value.trim());
  }

  return (
    <Card className="mx-auto w-full max-w-md">
      <form onSubmit={submit} className="flex flex-col gap-4">
        <p className="text-muted">{t("admin.tokenIntro")}</p>
        {notice && (
          <p role="alert" className="rounded-2xl bg-rose-soft px-4 py-3 font-semibold text-danger">
            {notice}
          </p>
        )}
        <Field id="admin-token" label={t("admin.tokenLabel")} hint={t("admin.tokenHint")}>
          <input
            id="admin-token"
            type="password"
            autoComplete="off"
            className={inputClass}
            value={value}
            onChange={(e) => setValue(e.target.value)}
          />
        </Field>
        <button type="submit" className={primaryButton}>
          {t("admin.enter")}
        </button>
      </form>
    </Card>
  );
}

export function AdminPage() {
  const { t } = useTranslation();
  const client = useQueryClient();
  const [token, setToken] = useState(readToken);
  const [tab, setTab] = useState<Tab>("overview");
  const [notice, setNotice] = useState<string>();

  // One request checks the token before the panels load.
  const probe = useAdminSignups(token);
  const failure = token && probe.error instanceof AdminError ? probe.error.kind : undefined;

  function signIn(value: string) {
    saveToken(value);
    setNotice(undefined);
    setToken(value);
  }

  function signOut(message?: string) {
    clearToken();
    client.removeQueries({ queryKey: ["admin"] });
    setNotice(message);
    setToken("");
  }

  if (failure === "unauthorized") {
    signOut(t("admin.unauthorized"));
  }

  const signedIn = token && failure !== "not_found";

  // Same warm light theme as the app, so the team sees what people see.
  return (
    <div className="min-h-dvh bg-canvas text-ink">
      <header className="border-b border-line bg-surface">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-3">
          <div className="flex items-center gap-2">
            <DieIcon />
            <div className="leading-tight">
              <p className="font-extrabold text-ink">{t("brand.name")}</p>
              <h1 className="text-sm font-semibold text-muted">{t("admin.title")}</h1>
            </div>
          </div>
          <div className="flex items-center gap-1">
            <Link
              to="/"
              className="rounded-full border-2 border-line px-4 py-1.5 text-sm font-bold text-ink hover:border-brand/60"
            >
              {t("admin.viewApp")}
            </Link>
            {token && (
              <button
                type="button"
                className="rounded-full px-3 py-1.5 text-sm font-semibold text-muted hover:bg-raised"
                onClick={() => signOut()}
              >
                {t("admin.logout")}
              </button>
            )}
          </div>
        </div>
        {signedIn && (
          <nav
            className="mx-auto grid max-w-5xl grid-cols-4 gap-1 px-4 pb-2 sm:flex"
            aria-label={t("admin.title")}
          >
            {tabs.map((x) => (
              <button
                key={x.id}
                type="button"
                aria-pressed={tab === x.id}
                onClick={() => setTab(x.id)}
                className={[
                  "min-h-10 rounded-full px-2 py-2 text-sm font-bold whitespace-nowrap transition-colors sm:px-4",
                  tab === x.id ? "bg-brand text-brand-ink shadow-sm" : "text-muted hover:bg-raised",
                ].join(" ")}
              >
                {t(x.label)}
              </button>
            ))}
          </nav>
        )}
      </header>

      <main className="mx-auto flex max-w-5xl flex-col gap-6 px-4 py-6">
        {!token && <TokenForm onSubmit={signIn} notice={notice} />}

        {token && failure === "not_found" && (
          <Card>
            <p role="alert">{t("admin.disabled")}</p>
          </Card>
        )}

        {signedIn && (
          <>
            {tab === "overview" && <OverviewPanel token={token} onOpen={setTab} />}
            {tab === "signups" && <SignupsPanel token={token} />}
            {tab === "venues" && <VenuesPanel token={token} />}
            {tab === "events" && <EventsPanel token={token} />}
          </>
        )}
      </main>
    </div>
  );
}
