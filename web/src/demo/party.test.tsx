import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, expect, test } from "vitest";
import { partyTitle } from "../components/partyTitle";
import i18n from "../i18n";
import { GroupPage } from "../pages/GroupPage";
import { demoParty, partyCalendar, sharedAffinities } from "./party";
import { PartyCard } from "./PartyCard";

const now = new Date("2026-12-14T15:00:00Z"); // a Monday

beforeEach(() => {
  void i18n.changeLanguage("pt-BR");
  sessionStorage.clear();
});

test("the demo party meets on the coming Thursday at 19:30 in São Paulo", () => {
  const party = demoParty(now);
  expect(party.startsAt).toBe("2026-12-17T22:30:00.000Z");
  expect(party.members.filter((m) => m.isYou)).toHaveLength(1);
});

test("shared affinities need at least half the table, strongest first", () => {
  const shared = sharedAffinities(demoParty(now).members);
  expect(shared[0]).toMatchObject({ count: 4 });
  for (const s of shared) expect(s.count * 2).toBeGreaterThanOrEqual(5);
});

test("titles come from the favourite game style, with a fallback", () => {
  expect(partyTitle(["deduction", "party"])).toBe("sheet.titles.deduction");
  expect(partyTitle(undefined)).toBe("sheet.titles.anything");
});

test("the calendar file holds the start, end and place", () => {
  const ics = partyCalendar(demoParty(now), "Roll Party");
  expect(ics).toContain("DTSTART:20261217T223000Z");
  expect(ics).toContain("DTEND:20261218T013000Z");
  expect(ics).toContain("LOCATION:Taverna do Dado");
});

test("the card leads to the group page", () => {
  render(
    <MemoryRouter>
      <PartyCard party={demoParty()} />
    </MemoryRouter>,
  );
  const link = screen.getByRole("link", { name: "Ver a sua mesa e revelar local e quem vai" });
  expect(link).toHaveAttribute("href", "/encontro");
});

test("before the reveal, the venue and names stay hidden and the price is shown", () => {
  render(
    <MemoryRouter>
      <GroupPage />
    </MemoryRouter>,
  );
  expect(screen.queryByText("Taverna do Dado")).not.toBeInTheDocument();
  expect(screen.queryByText("Ana")).not.toBeInTheDocument();
  expect(screen.getByText("Alma da festa")).toBeInTheDocument();
  expect(screen.getByRole("button", { name: /Revelar minha mesa · R\$\s?29,90/ })).toBeVisible();
  expect(screen.queryByRole("link", { name: "Adicionar à agenda" })).not.toBeInTheDocument();
});

test("finishing the account and paying (simulated) reveals the table", async () => {
  const user = userEvent.setup();
  render(
    <MemoryRouter>
      <GroupPage />
    </MemoryRouter>,
  );
  await user.click(screen.getByRole("button", { name: /Revelar minha mesa/ }));
  const dialog = screen.getByRole("dialog", { name: "Falta pouco para conhecer sua mesa" });
  await user.click(within(dialog).getByRole("button", { name: "Continuar com Google" }));
  await user.click(screen.getByRole("radio", { name: "Cartão" }));
  await user.click(screen.getByRole("button", { name: /Pagar R\$\s?29,90/ }));
  await waitFor(() => expect(screen.getByText("Taverna do Dado")).toBeInTheDocument());
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  expect(screen.getByText("Ana")).toBeInTheDocument();
});

test("the group page shows who is coming, what they share and an ice-breaker", async () => {
  const user = userEvent.setup();
  render(
    <MemoryRouter>
      <GroupPage />
    </MemoryRouter>,
  );
  await user.click(screen.getByRole("button", { name: "Pular e ver revelado (só na demo)" }));

  const who = screen.getByRole("heading", { name: "Quem vai (5)" }).closest("section")!;
  expect(within(who).getAllByRole("listitem")).toHaveLength(5);
  expect(within(who).getByText("Você")).toBeInTheDocument();
  expect(screen.getByRole("heading", { name: "Vocês têm em comum" })).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Adicionar à agenda" })).toHaveAttribute(
    "download",
    "roll-party.ics",
  );

  const first = screen.getByText(/Qual jogo você jogaria/);
  await user.click(screen.getByRole("button", { name: "Outra pergunta" }));
  expect(first).not.toBeInTheDocument();
  expect(screen.getByText(/melhor coisa que aconteceu/)).toBeInTheDocument();

  await user.click(screen.getByRole("button", { name: "Não vou conseguir ir" }));
  expect(screen.getByRole("status")).toHaveTextContent("sua vaga passa para outra pessoa");
});
