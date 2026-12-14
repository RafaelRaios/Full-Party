import type { MessageKey } from "../i18n/keys";

/**
 * A playful, gender-neutral title from the favourite game style: the light RPG
 * flavour of the character sheet. It describes a taste, never ranks a person.
 */
const titles: Record<string, MessageKey> = {
  party: "sheet.titles.party",
  strategy: "sheet.titles.strategy",
  cooperative: "sheet.titles.cooperative",
  deduction: "sheet.titles.deduction",
  cards: "sheet.titles.cards",
  anything: "sheet.titles.anything",
};

export function partyTitle(gameStyles: string[] | undefined): MessageKey {
  const first = gameStyles?.find((style) => style in titles);
  return first ? titles[first] : "sheet.titles.anything";
}

/** Short row labels for the character sheet, by profile question key. */
export const sheetRows: Record<string, MessageKey> = {
  board_game_experience: "sheet.rows.board_game_experience",
  game_styles: "sheet.rows.game_styles",
  table_vibe: "sheet.rows.table_vibe",
  music_taste: "sheet.rows.music_taste",
  life_values: "sheet.rows.life_values",
  looking_for: "sheet.rows.looking_for",
};
