import {
  getCountries,
  getCountryCallingCode,
  type CountryCode,
} from "libphonenumber-js/max";

export type Country = {
  code: CountryCode;
  name: string;
  dialCode: string;
};

const FALLBACK_NAMES: Partial<Record<CountryCode, string>> = {
  AC: "Ascension Island",
  TA: "Tristan da Cunha",
  XK: "Kosovo",
};

function regionName(code: CountryCode, names: Intl.DisplayNames | null) {
  try {
    const name = names?.of(code);
    if (name && name !== code) return name;
  } catch {
    // ignore unsupported region codes
  }
  return FALLBACK_NAMES[code] ?? code;
}

function buildCountries(lang: string): Country[] {
  let names: Intl.DisplayNames | null = null;
  try {
    names = new Intl.DisplayNames([lang], { type: "region" });
  } catch {
    names = null;
  }
  return getCountries()
    .map((code) => ({
      code,
      name: regionName(code, names),
      dialCode: getCountryCallingCode(code),
    }))
    .sort((a, b) => a.name.localeCompare(b.name, lang));
}

const regions = new Map<string, { all: Country[]; byCode: Map<string, Country> }>();

export function countriesFor(lang: string) {
  let result = regions.get(lang);
  if (!result) {
    const all = buildCountries(lang);
    result = { all, byCode: new Map(all.map((c) => [c.code, c])) };
    regions.set(lang, result);
  }
  return result;
}

export const COUNTRIES = countriesFor("en").all;

export function getCountry(code: string | undefined | null, lang = "en"): Country | undefined {
  if (!code) return undefined;
  return countriesFor(lang).byCode.get(code.toUpperCase() as CountryCode);
}

export function isCountryCode(code: string | undefined | null): code is CountryCode {
  return !!getCountry(code);
}

export const DEFAULT_COUNTRY: CountryCode = "US";

/** Countries shown at the top of the picker for quick access. */
export const POPULAR_COUNTRIES: CountryCode[] = [
  "US",
  "GB",
  "IN",
  "BR",
  "MX",
  "ID",
  "NG",
  "DE",
  "ES",
  "ZA",
];

export function flagSrc(code: string) {
  return `/flags/${code.toUpperCase()}.svg`;
}
