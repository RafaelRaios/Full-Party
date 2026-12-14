import { useMutation, useQuery } from "@tanstack/react-query";
import { api } from "../api/client";
import type { components } from "../api/schema";
import type { SignupRequest } from "./types";

type FieldError = components["schemas"]["FieldError"];
type SignupResponse = components["schemas"]["SignupResponse"];

export class SignupError extends Error {
  readonly kind: "contact_taken" | "invalid" | "unexpected";
  readonly fieldErrors: FieldError[];

  constructor(kind: SignupError["kind"], fieldErrors: FieldError[] = []) {
    super(kind);
    this.kind = kind;
    this.fieldErrors = fieldErrors;
  }
}

export function useCities() {
  return useQuery({
    queryKey: ["cities"],
    queryFn: async () => {
      const { data, response } = await api.GET("/cities");
      if (!response.ok || !data) throw new Error(`http ${response.status}`);
      return data.cities;
    },
  });
}

export function useSignupQuestions() {
  return useQuery({
    queryKey: ["profile-questions", "signup"],
    queryFn: async () => {
      const { data, response } = await api.GET("/profile-questions/{stage}", {
        params: { path: { stage: "signup" } },
      });
      if (!response.ok || !data) throw new Error(`http ${response.status}`);
      return data.questions;
    },
  });
}

export function useSignup() {
  return useMutation<SignupResponse, SignupError, SignupRequest>({
    mutationFn: async (body) => {
      const { data, error, response } = await api.POST("/signup", { body });
      if (data) return data;
      if (response.status === 409) throw new SignupError("contact_taken");
      if (response.status === 422 && error && "errors" in error) {
        throw new SignupError("invalid", error.errors);
      }
      throw new SignupError("unexpected");
    },
  });
}
