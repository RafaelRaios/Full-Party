import type { components } from "../api/schema";

type S = components["schemas"];

/** A city as the demo store keeps it: the public fields plus its currency. */
export type DemoCity = S["City"] & { currency: string };

// Every record here is fictional: names, venues and contacts are made up.
export const cities: DemoCity[] = [
  {
    slug: "sao-paulo",
    name: "São Paulo",
    timezone: "America/Sao_Paulo",
    status: "validating",
    currency: "BRL",
  },
  {
    slug: "belo-horizonte",
    name: "Belo Horizonte",
    timezone: "America/Sao_Paulo",
    status: "planned",
    currency: "BRL",
  },
  {
    slug: "rio-de-janeiro",
    name: "Rio de Janeiro",
    timezone: "America/Sao_Paulo",
    status: "planned",
    currency: "BRL",
  },
];

function options(list: [string, string, string][]): S["ProfileOption"][] {
  return list.map(([value, pt, en]) => ({ value, label: { "pt-BR": pt, "en-US": en } }));
}

// Same six questions as migration 0003 (stage = 'signup').
export const signupQuestions: S["ProfileQuestion"][] = [
  {
    key: "board_game_experience",
    answerType: "single",
    prompt: {
      "pt-BR": "Qual sua experiência com jogos de tabuleiro?",
      "en-US": "How much have you played board games?",
    },
    options: options([
      ["beginner", "Quase nenhuma, quero aprender", "Barely any, I want to learn"],
      ["casual", "Jogo de vez em quando", "I play now and then"],
      ["regular", "Jogo com frequência", "I play often"],
      ["enthusiast", "Sou fã, conheço muitos jogos", "Big fan, I know lots of games"],
    ]),
  },
  {
    key: "game_styles",
    answerType: "multi",
    maxChoices: 3,
    prompt: {
      "pt-BR": "Que tipo de jogo mais te anima?",
      "en-US": "Which kinds of games excite you most?",
    },
    options: options([
      ["party", "Party e sociais", "Party and social"],
      ["strategy", "Estratégia", "Strategy"],
      ["cooperative", "Cooperativos", "Cooperative"],
      ["deduction", "Dedução e blefe", "Deduction and bluffing"],
      ["cards", "Cartas rápidas", "Quick card games"],
      ["anything", "Topo qualquer um", "Up for anything"],
    ]),
  },
  {
    key: "table_vibe",
    answerType: "scale",
    prompt: {
      "pt-BR": "Que clima de mesa você prefere?",
      "en-US": "What kind of table vibe do you prefer?",
    },
    options: options([
      ["1", "Bem tranquilo, muito papo", "Very relaxed, lots of chat"],
      ["2", "Tranquilo", "Relaxed"],
      ["3", "Equilibrado", "Balanced"],
      ["4", "Animado", "Lively"],
      ["5", "Bem animado e competitivo", "Very lively and competitive"],
    ]),
  },
  {
    key: "music_taste",
    answerType: "multi",
    maxChoices: 3,
    prompt: {
      "pt-BR": "Que música você mais ouve?",
      "en-US": "What music do you listen to most?",
    },
    options: options([
      ["mpb_samba", "MPB e samba", "MPB and samba"],
      ["rock_indie", "Rock e indie", "Rock and indie"],
      ["pop", "Pop", "Pop"],
      ["rap_funk", "Rap, trap e funk", "Rap, trap and funk"],
      ["sertanejo", "Sertanejo, forró e pagode", "Sertanejo, forró and pagode"],
      ["electronic", "Eletrônica", "Electronic"],
      ["jazz_classic", "Jazz, blues e clássica", "Jazz, blues and classical"],
      ["eclectic", "Um pouco de tudo", "A bit of everything"],
    ]),
  },
  {
    key: "life_values",
    answerType: "multi",
    maxChoices: 3,
    prompt: {
      "pt-BR": "O que mais importa para você hoje?",
      "en-US": "What matters most to you right now?",
    },
    options: options([
      ["family", "Família", "Family"],
      ["friendship", "Amizades", "Friendships"],
      ["career", "Carreira e estudos", "Career and studies"],
      ["humor", "Humor e leveza", "Humor and lightness"],
      ["adventure", "Aventura e novidades", "Adventure and new things"],
      ["creativity", "Criatividade e arte", "Creativity and art"],
      ["health", "Saúde e esporte", "Health and sports"],
      ["causes", "Causas sociais", "Social causes"],
    ]),
  },
  {
    key: "looking_for",
    answerType: "multi",
    maxChoices: 2,
    prompt: {
      "pt-BR": "O que você busca nos encontros?",
      "en-US": "What are you looking for at the meetups?",
    },
    options: options([
      ["friends", "Fazer amigos", "Make friends"],
      ["new_in_town", "Conhecer gente, sou novo na cidade", "Meet people, I am new in town"],
      ["routine", "Sair da rotina", "Break the routine"],
      ["play_more", "Jogar mais", "Play more games"],
      ["circle", "Ampliar meu círculo", "Grow my circle"],
    ]),
  },
];

const day = 24 * 60 * 60 * 1000;

/** The local date (YYYY-MM-DD, UTC-3) of the given weekday, weeks away from now. */
export function weekdayDate(weekday: number, weeksFromNow: number, now = new Date()): string {
  const local = new Date(now.getTime() - 3 * 60 * 60 * 1000);
  const ahead = (weekday - local.getUTCDay() + 7) % 7;
  return new Date(local.getTime() + (ahead + 7 * weeksFromNow) * day).toISOString().slice(0, 10);
}

/** Builds the store's starting state; called again for each fresh store. */
export function seed(now = new Date()) {
  const venues: S["Venue"][] = [
    {
      id: "6f1c2a10-0000-4000-8000-000000000001",
      citySlug: "sao-paulo",
      cityName: "São Paulo",
      name: "Taverna do Dado",
      kind: "board_game_bar",
      neighborhood: "Pinheiros",
      address: "Rua Fictícia, 123",
      notes: "Falar com a gerente; 4 mesas grandes às quintas.",
      active: true,
    },
    {
      id: "6f1c2a10-0000-4000-8000-000000000002",
      citySlug: "sao-paulo",
      cityName: "São Paulo",
      name: "Café Meeple",
      kind: "cafe",
      neighborhood: "Vila Mariana",
      active: true,
    },
    {
      id: "6f1c2a10-0000-4000-8000-000000000003",
      citySlug: "sao-paulo",
      cityName: "São Paulo",
      name: "Bar da Esquina",
      kind: "bar",
      neighborhood: "Santa Cecília",
      active: true,
    },
  ];

  const series: S["Series"][] = [
    {
      id: "7a2b3c40-0000-4000-8000-000000000001",
      citySlug: "sao-paulo",
      cityName: "São Paulo",
      timezone: "America/Sao_Paulo",
      currency: "BRL",
      venueId: venues[0].id,
      venueName: venues[0].name,
      weekday: 4,
      startTime: "19:30",
      durationMinutes: 180,
      capacity: 24,
      bookingCutoffHours: 24,
      status: "active",
    },
  ];

  const events: S["Event"][] = [
    makeEvent(series[0], weekdayDate(4, -2, now), "8b3c4d50-0000-4000-8000-000000000001", {
      isPilot: true,
      priceCents: 0,
      status: "done",
      bookings: 18,
    }),
    makeEvent(series[0], weekdayDate(4, -1, now), "8b3c4d50-0000-4000-8000-000000000002", {
      isPilot: false,
      priceCents: 2990,
      status: "done",
      bookings: 21,
    }),
    makeEvent(series[0], weekdayDate(4, 0, now), "8b3c4d50-0000-4000-8000-000000000003", {
      isPilot: false,
      priceCents: 2990,
      status: "open",
      bookings: 14,
    }),
    makeEvent(series[0], weekdayDate(4, 1, now), "8b3c4d50-0000-4000-8000-000000000004", {
      isPilot: false,
      priceCents: 2990,
      status: "open",
      bookings: 5,
    }),
  ];

  const people: [string, string, number, string, string[]][] = [
    ["Ana", "sao-paulo", 27, "instagram", ["casual", "party", "4"]],
    ["Bruno", "sao-paulo", 31, "friend", ["regular", "strategy", "3"]],
    ["Carla", "sao-paulo", 24, "tiktok", ["beginner", "cooperative", "2"]],
    ["Diego", "sao-paulo", 29, "reddit", ["enthusiast", "deduction", "5"]],
    ["Elisa", "sao-paulo", 33, "poster", ["casual", "anything", "3"]],
    ["Fábio", "sao-paulo", 26, "venue", ["regular", "cards", "4"]],
    ["Gabi", "belo-horizonte", 22, "instagram", ["beginner", "party", "4"]],
    ["Hugo", "rio-de-janeiro", 35, "search", ["casual", "strategy", "2"]],
  ];
  const signups: S["SignupSummary"][] = people.map(
    ([firstName, citySlug, age, channel, [exp, style, vibe]], i) => ({
      id: `9c4d5e60-0000-4000-8000-00000000000${i + 1}`,
      firstName,
      email: `${firstName.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase()}@exemplo.com`,
      citySlug,
      cityName: cities.find((c) => c.slug === citySlug)!.name,
      age,
      createdAt: new Date(now.getTime() - (people.length - i) * 1.5 * day).toISOString(),
      availability: [
        { weekday: 4, timeBand: "evening_early" },
        { weekday: 6, timeBand: "afternoon" },
      ],
      answers: [
        { key: "board_game_experience", values: [exp] },
        { key: "game_styles", values: [style] },
        { key: "table_vibe", values: [vibe] },
        { key: "music_taste", values: ["eclectic"] },
        { key: "life_values", values: ["friendship", "humor"] },
        { key: "looking_for", values: ["friends"] },
      ],
      acquisitionChannel: channel as S["AcquisitionChannel"],
    }),
  );

  return { venues, series, events, signups };
}

export function makeEvent(
  series: S["Series"],
  date: string,
  id: string,
  extra: Pick<S["Event"], "isPilot" | "priceCents" | "status" | "bookings">,
): S["Event"] {
  const starts = new Date(`${date}T${series.startTime}:00-03:00`);
  return {
    id,
    seriesId: series.id,
    citySlug: series.citySlug,
    cityName: series.cityName,
    timezone: series.timezone,
    venueName: series.venueName,
    startsAt: starts.toISOString(),
    endsAt: new Date(starts.getTime() + series.durationMinutes * 60_000).toISOString(),
    bookingClosesAt: new Date(
      starts.getTime() - series.bookingCutoffHours * 60 * 60_000,
    ).toISOString(),
    capacity: series.capacity,
    currency: series.currency,
    ...extra,
  };
}
