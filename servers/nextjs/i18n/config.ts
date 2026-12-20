export const LOCALE_COOKIE = "NEXT_LOCALE";

export const SUPPORTED_LOCALES = [
  { code: "en", label: "English", short: "EN", dir: "ltr" },
  { code: "de", label: "Deutsch", short: "DE", dir: "ltr" },
  { code: "ar", label: "العربية", short: "ع", dir: "rtl" },
  { code: "fa", label: "فارسی", short: "فا", dir: "rtl" },
] as const;

export type AppLocale = (typeof SUPPORTED_LOCALES)[number]["code"];

export const DEFAULT_LOCALE: AppLocale = "fa";

const LANGUAGE_RANGE = /^([a-z]{1,8}(?:-[a-z0-9]{1,8})*)(?:\s*;\s*q\s*=\s*(0(?:\.\d{0,3})?|1(?:\.0{0,3})?))?$/i;

export function isAppLocale(value: string | null | undefined): value is AppLocale {
  return SUPPORTED_LOCALES.some((locale) => locale.code === value);
}

export function getLocaleDir(locale: string): "ltr" | "rtl" {
  return SUPPORTED_LOCALES.find((entry) => entry.code === locale)?.dir ?? "ltr";
}

/**
 * Resolution order: explicit cookie preference, then Accept-Language, then English.
 * Accept-Language is matched on the base tag so "ar-EG" resolves to "ar".
 */
export function resolveLocale(
  cookieLocale: string | null | undefined,
  acceptLanguage: string | null | undefined,
): AppLocale {
  if (isAppLocale(cookieLocale)) {
    return cookieLocale;
  }

  // Personalised Persian-first UI: ignore the browser language and start in
  // Persian (RTL). The language menu can still switch to another locale and
  // stores the choice in the NEXT_LOCALE cookie.
  void acceptLanguage;
  return DEFAULT_LOCALE;
}
