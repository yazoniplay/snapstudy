import sv from "./catalog/sv.json";
import ar from "./catalog/ar.json";
import es from "./catalog/es.json";
import fr from "./catalog/fr.json";
import de from "./catalog/de.json";
import pt from "./catalog/pt.json";
import hi from "./catalog/hi.json";
import zh from "./catalog/zh.json";
import ja from "./catalog/ja.json";
import tr_ from "./catalog/tr.json";

export type AppLanguage = "en" | "sv" | "ar" | "es" | "fr" | "de" | "pt" | "hi" | "zh" | "ja" | "tr";

export const APP_LANGUAGES: AppLanguage[] = ["en", "sv", "ar", "es", "fr", "de", "pt", "hi", "zh", "ja", "tr"];

// The English text is the key. English needs no catalog.
export const CATALOGS: Record<Exclude<AppLanguage, "en">, Record<string, string>> = { sv, ar, es, fr, de, pt, hi, zh, ja, tr: tr_ };

const LOCALES: Record<AppLanguage, string> = { en: "en-GB", sv: "sv-SE", ar: "ar", es: "es-ES", fr: "fr-FR", de: "de-DE", pt: "pt-BR", hi: "hi-IN", zh: "zh-CN", ja: "ja-JP", tr: "tr-TR" };

let current: AppLanguage = "en";

/** Called by LanguageProvider so code outside React renders in the chosen language. */
export function setCurrentLanguage(language: AppLanguage) {
  current = language;
}

export function currentLanguage() {
  return current;
}

/** Locale tag for dates and numbers. */
export function locale(language: AppLanguage = current) {
  return LOCALES[language];
}

function lookup(english: string, language: AppLanguage) {
  return language === "en" ? english : CATALOGS[language]?.[english] || english;
}

/** Translate `english`, filling `{name}` placeholders from `vars`. */
export function tr(english: string, vars?: Record<string, string | number>, language: AppLanguage = current): string {
  const text = lookup(english, language);
  return vars ? text.replace(/\{(\w+)\}/g, (match, name) => (name in vars ? String(vars[name]) : match)) : text;
}

/** Marks text kept in a constant; it is translated where it is rendered. */
export function msg(english: string) {
  return english;
}
