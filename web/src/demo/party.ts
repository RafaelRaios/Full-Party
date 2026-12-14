import { weekdayDate } from "./data";

/**
 * The matched group of the demo. Matching and bookings are not in the API yet,
 * so this view exists only under /demo and reads from here, not from the mock.
 */
export interface PartyMember {
  firstName: string;
  isYou?: boolean;
  color: string;
  answers: Record<string, string[]>;
}

export interface Party {
  startsAt: string; // ISO, UTC
  timezone: string;
  venueName: string;
  neighborhood: string;
  address: string;
  cityName: string;
  durationMinutes: number;
  priceCents: number;
  currency: string;
  members: PartyMember[];
}

export function demoParty(now = new Date()): Party {
  const date = weekdayDate(4, 0, now);
  return {
    startsAt: new Date(`${date}T19:30:00-03:00`).toISOString(),
    timezone: "America/Sao_Paulo",
    venueName: "Taverna do Dado",
    neighborhood: "Pinheiros",
    address: "Rua Fictícia, 123",
    cityName: "São Paulo",
    durationMinutes: 180,
    priceCents: 2990,
    currency: "BRL",
    members: [
      {
        firstName: "Você",
        isYou: true,
        color: "#c2410c",
        answers: {
          game_styles: ["cooperative", "party"],
          music_taste: ["mpb_samba", "rock_indie"],
          life_values: ["friendship", "humor"],
          looking_for: ["friends", "routine"],
        },
      },
      {
        firstName: "Ana",
        color: "#0f766e",
        answers: {
          game_styles: ["party", "cards"],
          music_taste: ["mpb_samba", "pop"],
          life_values: ["friendship", "adventure"],
          looking_for: ["friends", "new_in_town"],
        },
      },
      {
        firstName: "Bruno",
        color: "#2563eb",
        answers: {
          game_styles: ["strategy", "cooperative"],
          music_taste: ["rock_indie", "mpb_samba"],
          life_values: ["humor", "career"],
          looking_for: ["play_more", "friends"],
        },
      },
      {
        firstName: "Carla",
        color: "#db2777",
        answers: {
          game_styles: ["cooperative", "deduction"],
          music_taste: ["mpb_samba", "electronic"],
          life_values: ["friendship", "creativity"],
          looking_for: ["routine", "circle"],
        },
      },
      {
        firstName: "Diego",
        color: "#7c3aed",
        answers: {
          game_styles: ["deduction", "party"],
          music_taste: ["eclectic", "rock_indie"],
          life_values: ["humor", "friendship"],
          looking_for: ["friends", "play_more"],
        },
      },
    ],
  };
}

export interface Shared {
  questionKey: string;
  value: string;
  count: number;
}

/** What most of the group has in common, strongest first (at least half the table). */
export function sharedAffinities(members: PartyMember[], limit = 3): Shared[] {
  const counts = new Map<string, Shared>();
  for (const member of members) {
    for (const [questionKey, values] of Object.entries(member.answers)) {
      for (const value of values) {
        const id = `${questionKey}:${value}`;
        const entry = counts.get(id) ?? { questionKey, value, count: 0 };
        entry.count++;
        counts.set(id, entry);
      }
    }
  }
  return [...counts.values()]
    .filter((s) => s.count * 2 >= members.length && s.value !== "eclectic")
    .sort((a, b) => b.count - a.count)
    .slice(0, limit);
}

/** A calendar file for the meetup, so it lands in the person's own calendar. */
export function partyCalendar(party: Party, title: string): string {
  const stamp = (d: Date) =>
    d
      .toISOString()
      .replace(/[-:]/g, "")
      .replace(/\.\d{3}/, "");
  const start = new Date(party.startsAt);
  const end = new Date(start.getTime() + party.durationMinutes * 60_000);
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Roll Party//demo//PT",
    "BEGIN:VEVENT",
    `UID:${stamp(start)}-demo@roll-party`,
    `DTSTAMP:${stamp(new Date())}`,
    `DTSTART:${stamp(start)}`,
    `DTEND:${stamp(end)}`,
    `SUMMARY:${title}`,
    `LOCATION:${party.venueName}\\, ${party.address}\\, ${party.cityName}`,
    "END:VEVENT",
    "END:VCALENDAR",
  ].join("\r\n");
}
