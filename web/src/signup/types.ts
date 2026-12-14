import type { components } from "../api/schema";

export type City = components["schemas"]["City"];
export type ProfileQuestion = components["schemas"]["ProfileQuestion"];
export type TimeBand = components["schemas"]["TimeBand"];
export type AcquisitionChannel = components["schemas"]["AcquisitionChannel"];
export type SignupRequest = components["schemas"]["SignupRequest"];
export type FieldErrorCode = components["schemas"]["FieldError"]["code"];

export type ContactKind = "email" | "phone";

/** Slot key, such as "4:evening_early" (weekday 0 is Sunday). */
export type SlotKey = `${number}:${TimeBand}`;

export interface BasicsForm {
  firstName: string;
  contactKind: ContactKind;
  email: string;
  phone: string;
  citySlug: string;
  birthDate: string; // yyyy-mm-dd from <input type="date">
  availability: SlotKey[];
}

export interface ProfileForm {
  answers: Record<string, string[]>;
  acquisitionChannel: AcquisitionChannel | "";
  acceptTerms: boolean;
}

export const timeBands: TimeBand[] = ["morning", "afternoon", "evening_early", "evening_late"];

export const acquisitionChannels: AcquisitionChannel[] = [
  "instagram",
  "tiktok",
  "friend",
  "message_group",
  "reddit",
  "facebook",
  "poster",
  "venue",
  "search",
  "paid_ads",
  "other",
];
