import { useTranslation } from "react-i18next";
import type { MessageKey } from "../i18n/keys";
import type { AdminError } from "./api";

/** Returns a function that gives the translated server error of one field. */
export function useFieldError(error: AdminError | null) {
  const { t } = useTranslation();
  return (field: string): string | undefined => {
    const found = error?.fieldErrors.find((e) => e.field === field);
    return found ? t(`errors.${found.code}` satisfies MessageKey) : undefined;
  };
}
