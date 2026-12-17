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

function buildCountries(): Country[] {
  let names: Intl.DisplayNames | null = null;
  try {
    names = new Intl.DisplayNames(["en"], { type: "region" });
  } catch {
    names = null;
  }
  return getCountries()
    .map((code) => ({
      code,
      name: regionName(code, names),
      dialCode: getCountryCallingCode(code),
    }))
    .sort((a, b) => a.name.localeCompare(b.name, "en"));
}

export const COUNTRIES: Country[] = buildCountries();

const BY_CODE = new Map(COUNTRIES.map((c) => [c.code, c]));

export function getCountry(code: string | undefined | null): Country | undefined {
  if (!code) return undefined;
  return BY_CODE.get(code.toUpperCase() as CountryCode);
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
