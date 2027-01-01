import * as en from "../localize/languages/en.json";
import * as de from "../localize/languages/de.json";
import * as fr from "../localize/languages/fr.json";
import * as ru from "../localize/languages/ru.json";
import * as pl from "../localize/languages/pl.json";
import * as sk from "../localize/languages/sk.json";
import * as hr from "../localize/languages/hr.json";
import * as hu from "../localize/languages/hu.json";
import * as da from "../localize/languages/da.json";
import * as es from "../localize/languages/es.json";
import * as eu from "../localize/languages/eu.json";
import * as tr from "../localize/languages/tr.json";
import * as it from "../localize/languages/it.json";
import * as pt from "../localize/languages/pt.json";
import * as cn from "../localize/languages/cn.json";
import * as uk from "../localize/languages/uk.json";
import * as el from "../localize/languages/el.json";
import * as nl from "../localize/languages/nl.json";
import * as no from "../localize/languages/no.json";
import * as cs from "../localize/languages/cs.json";
import * as sl from "../localize/languages/sl.json";
import * as sv from "../localize/languages/sv.json";
import * as bg from "../localize/languages/bg.json";
import * as fi from "../localize/languages/fi.json";
import * as ro from "../localize/languages/ro.json";
import * as ca from "../localize/languages/ca.json";
import * as lv from "../localize/languages/lv.json";
import * as gl from "../localize/languages/gl.json";
import * as kr from "../localize/languages/kr.json";
import * as lt from "../localize/languages/lt.json";
import * as ptBR from "../localize/languages/pt-BR.json";
import { HomeAssistant } from "mushroom-cards/src/ha";
import * as mushroomEn from "mushroom-cards/src/translations/en.json";
import * as mushroomDe from "mushroom-cards/src/translations/de.json";

const languages: Record<string, unknown> = {
  en,
  de,
  fr,
  ru,
  sk,
  hr,
  hu,
  pl,
  da,
  es,
  eu,
  tr,
  it,
  pt,
  cn,
  uk,
  el,
  nl,
  no,
  cs,
  sl,
  sv,
  bg,
  fi,
  ro,
  ca,
  lv,
  gl,
  kr,
  lt,
  "pt-BR": ptBR,
};

const mushroomLanguages: Record<string, unknown> = {
  en: mushroomEn,
  de: mushroomDe,
};

const DEFAULT_LANG = "en";

const LANGUAGE_ALIASES: Record<string, string> = {
  "zh-Hans": "cn",
  ko: "kr",
  nb: "no",
  nn: "no",
};

const translationCache = new Map<string, Map<string, string | undefined>>();

function getLangs(hass?: HomeAssistant): string[] {
  const raw = hass?.locale?.language ?? DEFAULT_LANG;
  const langs = [raw];
  const primary = raw.split(/[-_]/)[0];
  if (primary && primary !== raw) langs.push(primary);
  for (const lang of [...langs]) {
    const alias = LANGUAGE_ALIASES[lang];
    if (alias && !langs.includes(alias)) langs.push(alias);
  }
  if (!langs.includes(DEFAULT_LANG)) langs.push(DEFAULT_LANG);
  return langs;
}

function resolvePath(source: unknown, key: string): string | undefined {
  let current: unknown = source;
  for (const segment of key.split(".")) {
    if (current == null || typeof current !== "object") return undefined;
    current = (current as Record<string, unknown>)[segment];
  }
  return typeof current === "string" ? current : undefined;
}

function getTranslatedString(key: string, lang: string): string | undefined {
  let langCache = translationCache.get(lang);
  if (!langCache) {
    langCache = new Map();
    translationCache.set(lang, langCache);
  }
  if (langCache.has(key)) {
    return langCache.get(key);
  }
  const value = resolvePath(languages[lang], key);
  langCache.set(key, value);
  return value;
}

function lookupMushroom(
  hass: HomeAssistant | undefined,
  key: string,
): string | undefined {
  const candidateKeys = key.startsWith("editor.card.generic.")
    ? [
        key,
        `editor.card.generic.data.${key.slice("editor.card.generic.".length)}`,
      ]
    : [key];
  for (const lang of getLangs(hass)) {
    const source = mushroomLanguages[lang];
    if (!source) continue;
    for (const candidate of candidateKeys) {
      const found = resolvePath(source, candidate);
      if (found !== undefined) return found;
    }
  }
  return undefined;
}

export function localizeMushroomSelectorValue(
  hass: HomeAssistant | undefined,
  key: string,
): string {
  return lookupMushroom(hass, `editor.card.generic.selector.${key}`) ?? "";
}

function lookup(
  hass: HomeAssistant | undefined,
  key: string,
): string | undefined {
  for (const lang of getLangs(hass)) {
    const translated = getTranslatedString(key, lang);
    if (translated !== undefined) return translated;
  }
  return undefined;
}

export function localize({
  hass,
  string,
  search = "",
  replace = "",
}: {
  hass?: HomeAssistant;
  string: string;
  search?: string;
  replace?: string;
}): string {
  let translated = lookup(hass, string);
  if (search !== "" && replace !== "" && typeof translated === "string") {
    translated = translated.replace(search, replace);
  }
  return translated ?? string;
}

export default function setupCustomlocalize(hass?: HomeAssistant) {
  return function (key: string) {
    return lookup(hass, key) ?? key;
  };
}

type Localizer = (key: string) => string;

let chainedCache:
  { language: string; custom: Localizer; mushroom: Localizer } | undefined;

export function createChainedLocalize(hass: HomeAssistant): Localizer {
  const language = hass.locale?.language ?? DEFAULT_LANG;
  if (!chainedCache || chainedCache.language !== language) {
    chainedCache = {
      language,
      custom: setupCustomlocalize(hass),
      mushroom: (key: string) => lookupMushroom(hass, key) ?? key,
    };
  }
  const { custom, mushroom } = chainedCache;
  return (key: string) => {
    const own = custom(key);
    if (own && own !== key) return own;
    const mush = mushroom(key);
    if (mush && mush !== key) return mush;
    return hass.localize(key);
  };
}
