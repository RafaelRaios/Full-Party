import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { createMockFetch } from "../demo/mockFetch";
import i18n from "../i18n";
import { AdminPage } from "./AdminPage";

function renderAdmin() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <AdminPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  void i18n.changeLanguage("pt-BR");
  sessionStorage.clear();
  // The demo's in-memory API accepts any token.
  vi.stubGlobal("fetch", createMockFetch());
});

afterEach(() => {
  vi.unstubAllGlobals();
});

async function signIn() {
  const user = userEvent.setup();
  renderAdmin();
  await user.type(screen.getByLabelText("Token de administração"), "anything");
  await user.click(screen.getByRole("button", { name: "Entrar" }));
  return user;
}

test("opens on an overview with the main numbers and a way back to the app", async () => {
  await signIn();

  expect(await screen.findByText("Próximo encontro")).toBeInTheDocument();
  expect(screen.getByText("Cadastros por cidade")).toBeInTheDocument();
  expect(screen.getByText("Como chegaram")).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Ver o app" })).toHaveAttribute("href", "/");
  // The newest demo signup shows first in the recent list.
  expect(screen.getByText("Hugo")).toBeInTheDocument();
});

test("signups can be searched and opened for details", async () => {
  const user = await signIn();
  await user.click(await screen.findByRole("button", { name: "Cadastros" }));

  await user.type(await screen.findByRole("searchbox"), "bru");
  const list = screen.getByRole("list");
  expect(within(list).getAllByRole("listitem")).toHaveLength(1);
  await user.click(within(list).getByText("Bruno"));
  expect(screen.getByText("bruno@exemplo.com")).toBeVisible();
});

test("the venue form stays tucked away until the admin adds one", async () => {
  const user = await signIn();
  await user.click(await screen.findByRole("button", { name: "Locais" }));

  expect(await screen.findByText("Taverna do Dado")).toBeInTheDocument();
  expect(screen.queryByLabelText("Nome do local")).not.toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: /Adicionar local/ }));
  expect(screen.getByLabelText("Nome do local")).toBeInTheDocument();
});
