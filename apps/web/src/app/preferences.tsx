import {
  createContext,
  use,
  startTransition,
  useContext,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { Direction } from "radix-ui";
import {
  appearanceFields,
  persist,
  preference,
  readThemeLibrary,
  type Appearance,
  type PersonalAppearance,
  type ThemeChoice,
  type ThemeLibraryEntry,
} from "@/lib/themes";
import { isBackgroundId, readPersonalBackground } from "@/lib/background";
import type { MessageKey } from "@/locales/en";
import {
  cachedMessages,
  loadMessages,
  detectLocale,
  isLocale,
  localeRegistry,
  type Locale,
} from "@/locales";

export { detectLocale } from "@/locales";
export type { Locale } from "@/locales";
const media = () => matchMedia("(prefers-color-scheme: dark)");
const subscribeSystem = (notify: () => void) => {
  const query = media();
  query.addEventListener("change", notify);
  return () => query.removeEventListener("change", notify);
};
const Preferences = createContext<{
  locale: Locale;
  messages: Record<MessageKey, string>;
  setLocale(value: Locale): void;
  direction: "ltr" | "rtl";
  theme: ThemeChoice;
  setTheme(value: ThemeChoice): void;
  resolvedTheme: "light" | "dark";
  sharedAppearance: Appearance;
  personal: PersonalAppearance | null;
  personalBackgroundURL: string | null;
  setPersonal(value: PersonalAppearance | null): boolean;
  library: ThemeLibraryEntry[];
  setLibrary(value: ThemeLibraryEntry[]): boolean;
  preview: Appearance | null;
  setPreview(value: Appearance | null): void;
  safeMode: boolean;
} | null>(null);

export function PreferencesProvider({
  children,
  appearance,
}: {
  children: ReactNode;
  appearance?: Appearance;
}) {
  const [requestedLocale, setLocaleState] = useState<Locale>(() => {
    const saved = preference("nexa.locale");
    return isLocale(saved) ? saved : detectLocale();
  });
  const messages =
    cachedMessages(requestedLocale) ?? use(loadMessages(requestedLocale));
  const locale =
    messages === cachedMessages(requestedLocale) ? requestedLocale : "zh-Hant";
  const [theme, setThemeState] = useState<ThemeChoice>(() => {
    const saved = preference("nexa.theme");
    return saved === "dark" || saved === "light" || saved === "system"
      ? saved
      : null;
  });
  const [personal, setPersonalState] = useState(window.NexaTheme.readPersonal);
  const [loadedBackground, setLoadedBackground] = useState<{
    id: string;
    url: string;
  } | null>(null);
  const personalBackgroundURL =
    loadedBackground && loadedBackground.id === personal?.background
      ? loadedBackground.url
      : null;
  useEffect(() => {
    const id = personal?.background;
    if (window.NexaTheme.safeMode || !isBackgroundId(id)) return;
    let active = true;
    let url = "";
    void readPersonalBackground(id)
      .then((image) => {
        if (!active || !image) return;
        url = URL.createObjectURL(image);
        setLoadedBackground({ id, url });
      })
      .catch(() => {
        // Unavailable browser storage leaves the background disabled, not the page.
      });
    return () => {
      active = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [personal?.background]);
  const [library, setLibraryState] = useState(readThemeLibrary);
  const [preview, setPreview] = useState<Appearance | null>(null);
  const setPersonal = useCallback((value: PersonalAppearance | null) => {
    if (value !== null && !window.NexaTheme.validPersonal(value)) return false;
    if (
      !persist(
        "nexa.personalAppearance",
        value === null ? null : JSON.stringify(value),
      )
    )
      return false;
    setPersonalState(value);
    return true;
  }, []);
  const setLibrary = useCallback((value: ThemeLibraryEntry[]) => {
    if (
      value.length > 10 ||
      value.some((entry) => !window.NexaTheme.validTheme(entry.theme))
    )
      return false;
    if (!persist("nexa.themes", JSON.stringify(value))) return false;
    setLibraryState(value);
    return true;
  }, []);
  const systemDark = useSyncExternalStore(
    subscribeSystem,
    () => media().matches,
    () => true,
  );
  const global = useMemo(
    () => appearance ?? window.NexaTheme.readAppearance(),
    [appearance],
  );
  const current = preview ?? global;
  const shared =
    current.theme === "light" || current.theme === "system"
      ? current.theme
      : "dark";
  const choice = (preview ? null : theme) ?? shared;
  const resolvedTheme =
    choice === "system" ? (systemDark ? "dark" : "light") : choice;
  const direction = localeRegistry[locale].direction;
  useLayoutEffect(() => {
    window.NexaTheme.apply(
      preview ?? global,
      preview ? null : theme,
      preview ? null : personal,
      preview ? null : personalBackgroundURL,
    );
  }, [global, theme, personal, personalBackgroundURL, preview, systemDark]);
  useEffect(() => {
    if (appearance)
      persist("nexa.appearance", JSON.stringify(appearanceFields(appearance)));
  }, [appearance]);
  useEffect(() => {
    if (!preview) return;
    const cancel = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        setPreview(null);
      }
    };
    window.addEventListener("keydown", cancel, true);
    return () => window.removeEventListener("keydown", cancel, true);
  }, [preview]);
  useLayoutEffect(() => {
    document.documentElement.lang = locale;
    document.documentElement.dir = direction;
  }, [locale, direction]);
  return (
    <Direction.Provider dir={direction}>
      <Preferences
        value={{
          locale,
          messages,
          direction,
          theme,
          resolvedTheme,
          sharedAppearance: global,
          personal,
          personalBackgroundURL,
          setPersonal,
          library,
          setLibrary,
          preview,
          setPreview,
          safeMode: window.NexaTheme.safeMode,
          setLocale(value) {
            persist("nexa.locale", value);
            startTransition(() => setLocaleState(value));
          },
          setTheme(value) {
            persist("nexa.theme", value);
            setThemeState(value);
          },
        }}
      >
        {children}
      </Preferences>
    </Direction.Provider>
  );
}

export function usePreferences() {
  const value = useContext(Preferences);
  if (!value) throw new Error("PreferencesProvider is required");
  return value;
}
export function useI18n() {
  const { locale, messages } = usePreferences();
  return {
    locale,
    t(key: MessageKey, values: Record<string, string | number> = {}) {
      const template = messages[key];
      return template.replace(/\{(\w+)\}/g, (_, name: string) =>
        String(values[name] ?? `{${name}}`),
      );
    },
  };
}
