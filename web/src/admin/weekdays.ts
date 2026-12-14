import type { MessageKey } from "../i18n/keys";

/** Indexed by weekday number, 0 = Sunday (the API and Postgres convention). */
export const shortWeekdayKeys: MessageKey[] = [
  "weekday.sun",
  "weekday.mon",
  "weekday.tue",
  "weekday.wed",
  "weekday.thu",
  "weekday.fri",
  "weekday.sat",
];

export const longWeekdayKeys: MessageKey[] = [
  "admin.weekdayLong.sun",
  "admin.weekdayLong.mon",
  "admin.weekdayLong.tue",
  "admin.weekdayLong.wed",
  "admin.weekdayLong.thu",
  "admin.weekdayLong.fri",
  "admin.weekdayLong.sat",
];

/** Monday first, the way people in Brazil read a week. */
export const weekdayOrder = [1, 2, 3, 4, 5, 6, 0];
