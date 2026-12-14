import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import enUS from "./en-US";
import ptBR from "./pt-BR";

void i18n.use(initReactI18next).init({
  resources: {
    "pt-BR": { translation: ptBR },
    "en-US": { translation: enUS },
  },
  lng: "pt-BR",
  fallbackLng: "pt-BR",
  interpolation: { escapeValue: false },
});

export default i18n;
