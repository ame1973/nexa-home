import type { MessageKey } from "./en";

export const localeRegistry = {
  "zh-Hant": {
    nativeName: "繁體中文",
    direction: "ltr",
    load: () => import("./zh-Hant").then((module) => module.zhHant),
  },
  "zh-Hans": {
    nativeName: "简体中文",
    direction: "ltr",
    load: () => import("./zh-Hans").then((module) => module.zhHans),
  },
  en: {
    nativeName: "English",
    direction: "ltr",
    load: () => import("./en").then((module) => module.en),
  },
  ja: {
    nativeName: "日本語",
    direction: "ltr",
    load: () => import("./ja").then((module) => module.ja),
  },
  ko: {
    nativeName: "한국어",
    direction: "ltr",
    load: () => import("./ko").then((module) => module.ko),
  },
  es: {
    nativeName: "Español",
    direction: "ltr",
    load: () => import("./es").then((module) => module.es),
  },
  fr: {
    nativeName: "Français",
    direction: "ltr",
    load: () => import("./fr").then((module) => module.fr),
  },
  de: {
    nativeName: "Deutsch",
    direction: "ltr",
    load: () => import("./de").then((module) => module.de),
  },
  "pt-BR": {
    nativeName: "Português (Brasil)",
    direction: "ltr",
    load: () => import("./pt-BR").then((module) => module.ptBR),
  },
  ru: {
    nativeName: "Русский",
    direction: "ltr",
    load: () => import("./ru").then((module) => module.ru),
  },
  ar: {
    nativeName: "العربية",
    direction: "rtl",
    load: () => import("./ar").then((module) => module.ar),
  },
  hi: {
    nativeName: "हिन्दी",
    direction: "ltr",
    load: () => import("./hi").then((module) => module.hi),
  },
} as const satisfies Record<
  string,
  {
    nativeName: string;
    direction: "ltr" | "rtl";
    load: () => Promise<Record<MessageKey, string>>;
  }
>;

export type Locale = keyof typeof localeRegistry;

export function isLocale(value: unknown): value is Locale {
  return typeof value === "string" && Object.hasOwn(localeRegistry, value);
}

export function detectLocale(
  languages: readonly string[] = navigator.languages,
): Locale {
  for (const language of languages) {
    try {
      const parsed = new Intl.Locale(language);
      if (parsed.language === "zh")
        return parsed.maximize().script === "Hant" ? "zh-Hant" : "zh-Hans";
      const candidate = parsed.language === "pt" ? "pt-BR" : parsed.language;
      if (isLocale(candidate)) return candidate;
    } catch {
      // Ignore malformed preference tags, never an invalid persisted locale.
    }
  }
  return "zh-Hant";
}

type Messages = Record<MessageKey, string>;
const messages = new Map<Locale, Messages>();
const pending = new Map<Locale, Promise<Messages>>();

export function cachedMessages(locale: Locale) {
  return messages.get(locale);
}

export function loadMessages(locale: Locale): Promise<Messages> {
  const current = pending.get(locale);
  if (current) return current;
  const request = localeRegistry[locale]
    .load()
    .then((dictionary) => {
      messages.set(locale, dictionary);
      return dictionary;
    })
    .catch((error) => {
      if (locale === "zh-Hant") throw error;
      return loadMessages("zh-Hant");
    });
  pending.set(locale, request);
  return request;
}
