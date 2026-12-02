import { createContext, useContext, useEffect, useState } from "react";
import { IntlProvider as UseIntlProvider } from "use-intl";

import { tellSite } from "@/lib/embed";
import { CLUB_TIME_ZONE } from "@/lib/time";

import en from "./en.json";
import fi from "./fi.json";
import { formats } from "./formats";

/**
 * The languages of the UI. Each one is named in its own language, so people can find
 * theirs whatever language is shown. To add one, create <code>.json next to en.json
 * (same keys) and list it here.
 */
export const LOCALES = [
  { code: "en", name: "English", short: "EN" },
  { code: "fi", name: "Suomi", short: "FI" },
];

const MESSAGES = { en, fi };
const DEFAULT_LOCALE = "en";
const STORAGE_KEY = "ehms.locale";

const isSupported = (code) =>
  typeof code === "string" && Object.hasOwn(MESSAGES, code);

/**
 * ?lang=fi in the address (the public website sends it, so the Dashboard opens in the
 * language the visitor was reading), else the saved choice, else the first supported
 * language of the browser, else English.
 */
function initialLocale() {
  const fromLink = new URLSearchParams(window.location.search).get("lang");
  if (isSupported(fromLink)) {
    try {
      localStorage.setItem(STORAGE_KEY, fromLink);
    } catch {
      // Storage blocked: the link's language still applies to this visit.
    }
    return fromLink;
  }
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (isSupported(saved)) return saved;
  } catch {
    // Storage blocked (private mode): fall back to the browser's languages.
  }
  const browserLanguages = navigator.languages?.length
    ? navigator.languages
    : [navigator.language];
  const match = browserLanguages
    .map((language) => language?.slice(0, 2).toLowerCase())
    .find(isSupported);
  return match ?? DEFAULT_LOCALE;
}

const LocaleContext = createContext(null);

/** The current language and a function to change it: { locale, setLocale }. */
export function useLocaleSetting() {
  return useContext(LocaleContext);
}

/** All dates and times in the UI are shown in club time, whatever the device's zone is. */
export function IntlProvider({ children }) {
  const [locale, setLocaleState] = useState(initialLocale);

  function setLocale(code) {
    if (!isSupported(code)) return;
    setLocaleState(code);
    // In the website's login pop-up, the website behind switches language too.
    tellSite({ type: "lang", lang: code });
    try {
      localStorage.setItem(STORAGE_KEY, code);
    } catch {
      // Without storage the choice lasts until the page is reloaded.
    }
  }

  // Screen readers, spell checkers and browser translation read the page language here.
  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  return (
    <LocaleContext value={{ locale, setLocale }}>
      <UseIntlProvider
        locale={locale}
        messages={MESSAGES[locale]}
        formats={formats}
        timeZone={CLUB_TIME_ZONE}
      >
        {children}
      </UseIntlProvider>
    </LocaleContext>
  );
}
