import { localeRegistry as definitions, type Locale } from "../locales";
export { detectLocale, isLocale, type Locale } from "../locales";
import { ar } from "../locales/ar";
import { de } from "../locales/de";
import { en } from "../locales/en";
import { es } from "../locales/es";
import { fr } from "../locales/fr";
import { hi } from "../locales/hi";
import { ja } from "../locales/ja";
import { ko } from "../locales/ko";
import { ptBR } from "../locales/pt-BR";
import { ru } from "../locales/ru";
import { zhHant } from "../locales/zh-Hant";
import { zhHans } from "../locales/zh-Hans";

const dictionaries = {
  ar: ar,
  de: de,
  en: en,
  es: es,
  fr: fr,
  hi: hi,
  ja: ja,
  ko: ko,
  "pt-BR": ptBR,
  ru: ru,
  "zh-Hant": zhHant,
  "zh-Hans": zhHans,
};

export const localeRegistry = Object.fromEntries(
  Object.entries(definitions).map(([key, definition]) => [
    key,
    { ...definition, messages: dictionaries[key as Locale] },
  ]),
) as {
  [K in Locale]: (typeof definitions)[K] & {
    messages: (typeof dictionaries)[K];
  };
};
