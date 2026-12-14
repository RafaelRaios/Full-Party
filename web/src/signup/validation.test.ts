import { describe, expect, test } from "vitest";
import type { BasicsForm, ProfileQuestion } from "./types";
import {
  ageOn,
  birthDateBounds,
  isEmail,
  localized,
  normalizePhone,
  validateBasics,
  validateProfile,
} from "./validation";

const today = new Date(2026, 11, 8);

describe("normalizePhone", () => {
  test.each([
    ["(11) 91234-5678", "+5511912345678"],
    ["11 3456-7890", "+551134567890"],
    ["5511912345678", "+5511912345678"],
    ["+1 (310) 555-0100", "+13105550100"],
  ])("%s -> %s", (input, want) => {
    expect(normalizePhone(input)).toBe(want);
  });

  test.each(["", "1234", "+0 11 91234-5678", "abc"])("rejects %j", (input) => {
    expect(normalizePhone(input)).toBeNull();
  });
});

test("the birth date picker only offers adults, up to 120 years old", () => {
  expect(birthDateBounds(new Date(2026, 11, 14))).toEqual({ min: "1906-12-14", max: "2008-12-14" });
});

test("isEmail", () => {
  expect(isEmail(" ana@example.com ")).toBe(true);
  expect(isEmail("ana@localhost")).toBe(false);
  expect(isEmail("Ana <ana@example.com>")).toBe(false);
});

test("ageOn counts whole years", () => {
  expect(ageOn("2000-12-09", today)).toBe(25);
  expect(ageOn("2000-12-08", today)).toBe(26);
  expect(ageOn("not a date", today)).toBeNull();
});

const basics: BasicsForm = {
  firstName: "Ana",
  contactKind: "email",
  email: "ana@example.com",
  phone: "",
  citySlug: "sao-paulo",
  birthDate: "1998-05-20",
  availability: ["4:evening_early"],
};

describe("validateBasics", () => {
  test("accepts a complete form", () => {
    expect(validateBasics(basics, today)).toEqual({});
  });

  test("reports each missing field", () => {
    const errors = validateBasics(
      { ...basics, firstName: " ", email: "", citySlug: "", birthDate: "", availability: [] },
      today,
    );
    expect(errors).toEqual({
      firstName: "required",
      email: "required",
      citySlug: "required",
      birthDate: "required",
      availability: "required",
    });
  });

  test("checks the phone only when phone is the contact", () => {
    expect(validateBasics({ ...basics, contactKind: "phone", phone: "123" }, today)).toEqual({
      phone: "invalid",
    });
    expect(validateBasics({ ...basics, email: "bad" }, today)).toEqual({ email: "invalid" });
  });

  test("requires adults", () => {
    expect(validateBasics({ ...basics, birthDate: "2010-01-01" }, today)).toEqual({
      birthDate: "too_young",
    });
  });
});

const questions: ProfileQuestion[] = [
  { key: "vibe", answerType: "scale", prompt: { "pt-BR": "Clima?" }, options: [] },
  {
    key: "styles",
    answerType: "multi",
    prompt: { "pt-BR": "Estilos?" },
    options: [],
    maxChoices: 2,
  },
];

test("validateProfile", () => {
  expect(
    validateProfile(
      { answers: { styles: ["a", "b", "c"] }, acquisitionChannel: "", acceptTerms: false },
      questions,
    ),
  ).toEqual({
    "answers.vibe": "required",
    "answers.styles": "too_many",
    acceptTerms: "must_accept",
  });
  expect(
    validateProfile(
      { answers: { vibe: ["3"], styles: ["a"] }, acquisitionChannel: "", acceptTerms: true },
      questions,
    ),
  ).toEqual({});
});

test("localized falls back to pt-BR", () => {
  expect(localized({ "pt-BR": "Oi", "en-US": "Hi" }, "en-US")).toBe("Hi");
  expect(localized({ "pt-BR": "Oi" }, "en-US")).toBe("Oi");
});
