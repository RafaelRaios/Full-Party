import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import i18n from "../i18n";
import { SignupPage } from "./SignupPage";

const cities = {
  cities: [
    { slug: "sao-paulo", name: "São Paulo", timezone: "America/Sao_Paulo", status: "validating" },
    {
      slug: "rio-de-janeiro",
      name: "Rio de Janeiro",
      timezone: "America/Sao_Paulo",
      status: "planned",
    },
  ],
};

const questions = {
  questions: [
    {
      key: "board_game_experience",
      answerType: "single",
      prompt: { "pt-BR": "Qual sua experiência?", "en-US": "Experience?" },
      options: [
        { value: "beginner", label: { "pt-BR": "Quase nenhuma", "en-US": "Barely any" } },
        { value: "casual", label: { "pt-BR": "De vez em quando", "en-US": "Now and then" } },
      ],
    },
    {
      key: "game_styles",
      answerType: "multi",
      maxChoices: 2,
      prompt: { "pt-BR": "Que tipo de jogo?", "en-US": "Which games?" },
      options: [
        { value: "party", label: { "pt-BR": "Party", "en-US": "Party" } },
        { value: "strategy", label: { "pt-BR": "Estratégia", "en-US": "Strategy" } },
        { value: "cards", label: { "pt-BR": "Cartas", "en-US": "Cards" } },
      ],
    },
  ],
};

type Reply = { status: number; body: unknown };

let signupReply: Reply;
let posted: unknown[];

function json(status: number, body: unknown) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

beforeEach(() => {
  void i18n.changeLanguage("pt-BR");
  posted = [];
  signupReply = {
    status: 201,
    body: { id: "6f1c1c1e-6c55-4f3c-9a3e-2b1f7b0d6a10", cityStatus: "validating" },
  };
  vi.stubGlobal(
    "fetch",
    vi.fn(async (request: Request) => {
      const path = new URL(request.url).pathname;
      if (path === "/api/cities") return json(200, cities);
      if (path === "/api/profile-questions/signup") return json(200, questions);
      if (path === "/api/signup" && request.method === "POST") {
        posted.push(await request.json());
        return json(signupReply.status, signupReply.body);
      }
      return json(404, { code: "not_found", message: path });
    }),
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
});

function renderSignup() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <SignupPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
  return userEvent.setup();
}

async function fillBasics(
  user: ReturnType<typeof userEvent.setup>,
  opts: { city?: string; phone?: string } = {},
) {
  await user.type(await screen.findByLabelText("Seu nome"), "Ana Maria");
  if (opts.phone) {
    await user.click(screen.getByRole("radio", { name: "Celular" }));
    await user.type(screen.getByLabelText("Celular com DDD"), opts.phone);
  } else {
    await user.type(screen.getByLabelText("E-mail"), "ana@example.com");
  }
  await user.selectOptions(screen.getByLabelText("Cidade"), opts.city ?? "sao-paulo");
  await user.selectOptions(screen.getByLabelText("Dia"), "20");
  await user.selectOptions(screen.getByLabelText("Mês"), "05");
  await user.selectOptions(screen.getByLabelText("Ano"), "1998");
  await user.click(screen.getByRole("button", { name: "Qui · Começo da noite" }));
  await user.click(screen.getByRole("button", { name: "Continuar" }));
}

async function fillProfile(user: ReturnType<typeof userEvent.setup>) {
  await user.click(await screen.findByRole("radio", { name: "De vez em quando" }));
  await user.click(screen.getByRole("checkbox", { name: "Party" }));
  await user.click(screen.getByRole("checkbox", { name: "Cartas" }));
  await user.selectOptions(
    screen.getByLabelText("Como você conheceu a gente? (opcional)"),
    "instagram",
  );
  await user.click(screen.getByLabelText(/Li e aceito/));
}

test("shows every missing field on step 1", async () => {
  const user = renderSignup();
  await user.click(await screen.findByRole("button", { name: "Continuar" }));
  expect(screen.getAllByText("Campo obrigatório.")).toHaveLength(5);
  expect(screen.getByText("Passo 1 de 2 · Sobre você")).toBeInTheDocument();
});

test("lists planned cities as a waitlist", async () => {
  renderSignup();
  const select = await screen.findByLabelText("Cidade");
  expect(
    within(select).getByRole("option", { name: "Rio de Janeiro (em breve, lista de espera)" }),
  ).toBeInTheDocument();
  expect(within(select).getByRole("option", { name: "São Paulo" })).toBeInTheDocument();
});

test("signs up with e-mail and the initial profile", async () => {
  const user = renderSignup();
  await fillBasics(user);
  expect(await screen.findByText("Passo 2 de 2 · Seu jeito")).toBeInTheDocument();
  await fillProfile(user);
  await user.click(screen.getByRole("button", { name: "Enviar" }));

  expect(await screen.findByText("Tudo certo, Ana!")).toBeInTheDocument();
  expect(screen.getByText(/próximo encontro em São Paulo/)).toBeInTheDocument();
  // The answers come back as a character sheet.
  expect(screen.getByRole("heading", { name: "Ana" })).toBeInTheDocument();
  expect(screen.getByText("Sua ficha")).toBeInTheDocument();
  expect(posted).toEqual([
    {
      firstName: "Ana Maria",
      email: "ana@example.com",
      citySlug: "sao-paulo",
      birthDate: "1998-05-20",
      availability: [{ weekday: 4, timeBand: "evening_early" }],
      answers: [
        { key: "board_game_experience", values: ["casual"] },
        { key: "game_styles", values: ["party", "cards"] },
      ],
      acquisitionChannel: "instagram",
      locale: "pt-BR",
      acceptTerms: true,
    },
  ]);
});

test("sends a Brazilian phone in E.164 and confirms the waitlist", async () => {
  signupReply = {
    status: 201,
    body: { id: "6f1c1c1e-6c55-4f3c-9a3e-2b1f7b0d6a10", cityStatus: "planned" },
  };
  const user = renderSignup();
  await fillBasics(user, { phone: "(21) 91234-5678", city: "rio-de-janeiro" });
  await fillProfile(user);
  await user.click(screen.getByRole("button", { name: "Enviar" }));

  expect(await screen.findByText(/lista de espera de Rio de Janeiro/)).toBeInTheDocument();
  const body = posted[0] as Record<string, unknown>;
  expect(body.phone).toBe("+5521912345678");
  expect(body).not.toHaveProperty("email");
});

test("caps multi-choice answers at maxChoices", async () => {
  const user = renderSignup();
  await fillBasics(user);
  for (const name of ["Party", "Estratégia", "Cartas"]) {
    await user.click(await screen.findByRole("checkbox", { name }));
  }
  expect(screen.getByRole("checkbox", { name: "Cartas" })).toHaveAttribute("aria-checked", "false");
  expect(screen.getByText("Escolha até 2")).toBeInTheDocument();
});

test("requires every answer and the terms before sending", async () => {
  const user = renderSignup();
  await fillBasics(user);
  await user.click(await screen.findByRole("button", { name: "Enviar" }));
  expect(screen.getAllByText("Campo obrigatório.")).toHaveLength(2);
  expect(screen.getByText("É preciso aceitar para continuar.")).toBeInTheDocument();
  expect(posted).toHaveLength(0);
});

test("explains when the contact is already registered", async () => {
  signupReply = { status: 409, body: { code: "contact_taken", message: "taken" } };
  const user = renderSignup();
  await fillBasics(user);
  await fillProfile(user);
  await user.click(screen.getByRole("button", { name: "Enviar" }));
  expect(await screen.findByText("Esse e-mail ou celular já está cadastrado.")).toBeInTheDocument();
});

test("returns to step 1 when the server rejects a step 1 field", async () => {
  signupReply = {
    status: 422,
    body: { code: "invalid_fields", message: "x", errors: [{ field: "email", code: "invalid" }] },
  };
  const user = renderSignup();
  await fillBasics(user);
  await fillProfile(user);
  await user.click(screen.getByRole("button", { name: "Enviar" }));
  expect(await screen.findByText("Confira o e-mail.")).toBeInTheDocument();
  expect(screen.getByText("Passo 1 de 2 · Sobre você")).toBeInTheDocument();
});

test("shows an error when the signup data cannot load", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => json(500, { code: "internal", message: "internal error" })),
  );
  renderSignup();
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Não conseguimos carregar o cadastro.",
  );
});

test("renders questions in English", async () => {
  await i18n.changeLanguage("en-US");
  const user = renderSignup();
  await user.type(await screen.findByLabelText("Your name"), "Ana");
  expect(screen.getByRole("button", { name: "Continue" })).toBeInTheDocument();
});
