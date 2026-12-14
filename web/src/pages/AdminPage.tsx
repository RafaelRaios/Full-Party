import { useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { AdminError, clearToken, readToken, saveToken, useAdminSignups } from "../admin/api";
import { EventsPanel } from "../admin/EventsPanel";
import { SignupsPanel } from "../admin/SignupsPanel";
import { VenuesPanel } from "../admin/VenuesPanel";
import { Field, inputClass } from "../components/Field";
import type { MessageKey } from "../i18n/keys";

type Tab = "signups" | "venues" | "events";

const tabs: { id: Tab; label: MessageKey }[] = [
  { id: "signups", label: "admin.tabSignups" },
  { id: "venues", label: "admin.tabVenues" },
  { id: "events", label: "admin.tabEvents" },
];

function TokenForm({ onSubmit, notice }: { onSubmit: (token: string) => void; notice?: string }) {
  const { t } = useTranslation();
  const [value, setValue] = useState("");

  function submit(e: FormEvent) {
    e.preventDefault();
    if (value.trim()) onSubmit(value.trim());
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      {notice && (
        <p role="alert" className="text-rose-300">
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
      <button
        type="submit"
        className="rounded-xl bg-amber-400 px-4 py-3 font-semibold text-slate-900"
      >
        {t("admin.enter")}
      </button>
    </form>
  );
}

export function AdminPage() {
  const { t } = useTranslation();
  const client = useQueryClient();
  const [token, setToken] = useState(readToken);
  const [tab, setTab] = useState<Tab>("signups");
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

  // The internal area keeps the dark theme (semantic tokens, src/index.css).
  return (
    <div className="theme-dark min-h-dvh bg-canvas text-ink">
      <main className="mx-auto flex min-h-dvh max-w-2xl flex-col gap-6 px-4 py-8">
        <header className="flex items-center justify-between">
          <h1 className="text-2xl font-semibold text-white">{t("admin.title")}</h1>
          {token && (
            <button type="button" className="text-sm text-slate-400" onClick={() => signOut()}>
              {t("admin.logout")}
            </button>
          )}
        </header>

        {!token && <TokenForm onSubmit={signIn} notice={notice} />}

        {token && failure === "not_found" && <p role="alert">{t("admin.disabled")}</p>}

        {token && failure !== "not_found" && (
          <>
            <nav className="flex gap-2" aria-label={t("admin.title")}>
              {tabs.map((x) => (
                <button
                  key={x.id}
                  type="button"
                  aria-pressed={tab === x.id}
                  onClick={() => setTab(x.id)}
                  className={
                    tab === x.id
                      ? "rounded-full bg-amber-400 px-4 py-2 text-sm font-semibold text-slate-900"
                      : "rounded-full border border-slate-600 px-4 py-2 text-sm text-slate-200"
                  }
                >
                  {t(x.label)}
                </button>
              ))}
            </nav>
            {tab === "signups" && <SignupsPanel token={token} />}
            {tab === "venues" && <VenuesPanel token={token} />}
            {tab === "events" && <EventsPanel token={token} />}
          </>
        )}
      </main>
    </div>
  );
}
