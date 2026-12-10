import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import i18n from "../i18n";
import { MemoryRouter } from "react-router-dom";
import { HomePage } from "./HomePage";

function renderHome() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <HomePage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  void i18n.changeLanguage("pt-BR");
});

afterEach(() => {
  vi.unstubAllGlobals();
});

test("renders the brand name from i18n", () => {
  vi.stubGlobal(
    "fetch",
    vi.fn(() => new Promise(() => undefined)),
  );
  renderHome();
  expect(screen.getByText("Roll Party")).toBeInTheDocument();
});

test("shows a loading status while the API is checked", () => {
  vi.stubGlobal(
    "fetch",
    vi.fn(() => new Promise(() => undefined)),
  );
  renderHome();
  expect(screen.getByTestId("api-status")).toHaveTextContent("Checando a API");
});

test("shows a healthy API status", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => {
      return new Response(JSON.stringify({ status: "ok", app: "Roll Party", database: "up" }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }),
  );
  renderHome();
  await waitFor(() => {
    expect(screen.getByTestId("api-status")).toHaveTextContent("API no ar, banco respondendo.");
  });
});

test("shows an unavailable API status", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => {
      return new Response("nope", { status: 500 });
    }),
  );
  renderHome();
  await waitFor(() => {
    expect(screen.getByTestId("api-status")).toHaveTextContent("API indisponível no momento.");
  });
});

test("links to the signup", () => {
  vi.stubGlobal(
    "fetch",
    vi.fn(() => new Promise(() => undefined)),
  );
  renderHome();
  expect(screen.getByRole("link", { name: "Quero participar" })).toHaveAttribute(
    "href",
    "/cadastro",
  );
});
