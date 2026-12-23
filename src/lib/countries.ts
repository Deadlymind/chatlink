import { latinDigits } from "./digits";

/**
 * Countries and their dial codes, without the phone library: that one weighs more than the
 * rest of the page and only comes once somebody can type. A test holds this list against it.
 */
const table =
  "AC247 AD376 AE971 AF93 AG1 AI1 AL355 AM374 AO244 AR54 AS1 AT43 AU61 AW297 AX358 AZ994 BA387 BB1 BD880 BE32 BF226 BG359 BH973 BI257 BJ229 BL590 BM1 BN673 BO591 BQ599 BR55 BS1 BT975 BW267 BY375 BZ501 CA1 CC61 CD243 CF236 CG242 CH41 CI225 CK682 CL56 CM237 CN86 CO57 CR506 CU53 CV238 CW599 CX61 CY357 CZ420 DE49 DJ253 DK45 DM1 DO1 DZ213 EC593 EE372 EG20 EH212 ER291 ES34 ET251 FI358 FJ679 FK500 FM691 FO298 FR33 GA241 GB44 GD1 GE995 GF594 GG44 GH233 GI350 GL299 GM220 GN224 GP590 GQ240 GR30 GT502 GU1 GW245 GY592 HK852 HN504 HR385 HT509 HU36 ID62 IE353 IL972 IM44 IN91 IO246 IQ964 IR98 IS354 IT39 JE44 JM1 JO962 JP81 KE254 KG996 KH855 KI686 KM269 KN1 KP850 KR82 KW965 KY1 KZ7 LA856 LB961 LC1 LI423 LK94 LR231 LS266 LT370 LU352 LV371 LY218 MA212 MC377 MD373 ME382 MF590 MG261 MH692 MK389 ML223 MM95 MN976 MO853 MP1 MQ596 MR222 MS1 MT356 MU230 MV960 MW265 MX52 MY60 MZ258 NA264 NC687 NE227 NF672 NG234 NI505 NL31 NO47 NP977 NR674 NU683 NZ64 OM968 PA507 PE51 PF689 PG675 PH63 PK92 PL48 PM508 PR1 PS970 PT351 PW680 PY595 QA974 RE262 RO40 RS381 RU7 RW250 SA966 SB677 SC248 SD249 SE46 SG65 SH290 SI386 SJ47 SK421 SL232 SM378 SN221 SO252 SR597 SS211 ST239 SV503 SX1 SY963 SZ268 TA290 TC1 TD235 TG228 TH66 TJ992 TK690 TL670 TM993 TN216 TO676 TR90 TT1 TV688 TW886 TZ255 UA380 UG256 US1 UY598 UZ998 VA39 VC1 VE58 VG1 VI1 VN84 VU678 WF681 WS685 XK383 YE967 YT262 ZA27 ZM260 ZW263";

/** Two letters, as in ISO 3166. */
export type CountryCode = string;
export type Country = { code: CountryCode; name: string; dial: string };

const dials = new Map(table.split(" ").map((entry) => [entry.slice(0, 2), entry.slice(2)]));
export const countryCodes: readonly CountryCode[] = [...dials.keys()];
export const dialOf = (code: CountryCode): string => dials.get(code) ?? "";
export const isCountryCode = (code: unknown): code is CountryCode => typeof code === "string" && dials.has(code);

export const fallbackCountry: CountryCode = "US";
/** Where a visitor is at home, as far as the languages of the browser tell: "it-IT" says it, "de" alone most likely means Germany. */
export function countryOf(languages: readonly string[]): CountryCode {
  for (const language of languages) {
    try {
      const locale = new Intl.Locale(language);
      const found = locale.region ?? locale.maximize().region;
      if (isCountryCode(found)) return found;
    } catch {
      // Not a language tag.
    }
  }
  return fallbackCountry;
}
/** Where the numbers of this app come from most often: they stand on top of the list. */
export const popularCountries: readonly CountryCode[] = ["US", "GB", "IN", "BR", "MX", "ID", "NG", "DE", "ES", "ZA"];

const withoutName: Record<string, string> = { AC: "Ascension Island", TA: "Tristan da Cunha", XK: "Kosovo" };
const known = new Map<string, readonly Country[]>();

/** All countries with their names in one language, sorted as people there would. */
export function countriesIn(language: string): readonly Country[] {
  const made = known.get(language);
  if (made) return made;
  let names: Intl.DisplayNames | undefined;
  try {
    names = new Intl.DisplayNames([language], { type: "region" });
  } catch {
    // Without them the codes have to do.
  }
  const nameOf = (code: string) => {
    let name: string | undefined;
    try {
      name = names?.of(code);
    } catch {
      // Not a region this browser knows.
    }
    return name && name !== code ? name : (withoutName[code] ?? code);
  };
  const list = countryCodes.map((code) => ({ code, name: nameOf(code), dial: dialOf(code) })).sort((a, b) => a.name.localeCompare(b.name, language));
  known.set(language, list);
  return list;
}

/** The largest country of every code that several share: their numbers are read by the same rules. */
const largest: Record<string, CountryCode> = { 1: "US", 7: "RU", 39: "IT", 44: "GB", 47: "NO", 61: "AU", 212: "MA", 262: "RE", 290: "SH", 358: "FI", 590: "GP", 599: "CW" };
/** What people write into tables, although no list of countries has it. */
const nicknames: Record<string, CountryCode> = { uk: "GB", "great britain": "GB", england: "GB", scotland: "GB", wales: "GB", "northern ireland": "GB", usa: "US", america: "US", "united states of america": "US", holland: "NL", uae: "AE", "czech republic": "CZ", turkey: "TR", "ivory coast": "CI" };
const simple = (text: string) => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[.’']/g, "").replace(/^the /, "").replace(/\s+/g, " ").trim();
const byName = new Map<string, ReadonlyMap<string, CountryCode>>();
function namesIn(language: string): ReadonlyMap<string, CountryCode> {
  const made = byName.get(language);
  if (made) return made;
  const list = new Map(countriesIn(language).map(({ code, name }) => [simple(name), code]));
  byName.set(language, list);
  return list;
}

const ownNames = new Map<CountryCode, string>();
/** What a country is called at home, in its largest language: Deutschland, España, 日本. */
function ownName(code: CountryCode): string {
  const made = ownNames.get(code);
  if (made !== undefined) return made;
  let name = "";
  try {
    const { language } = new Intl.Locale("und", { region: code }).maximize();
    name = new Intl.DisplayNames([language ?? "en"], { type: "region", fallback: "none" }).of(code) ?? "";
  } catch {
    // Not a region this browser knows.
  }
  ownNames.set(code, name);
  return name;
}

/** The country somebody means with "DE", "Germany", "Deutschland", "UK", "+49" or "0049". */
export function countryFrom(text: string, language = "en"): CountryCode | null {
  const code = text.trim().toUpperCase();
  if (isCountryCode(code)) return code;
  const dial = /^(?:\+|00)?(\d{1,3})$/.exec(latinDigits(text).trim())?.[1];
  if (dial) return largest[dial] ?? countryCodes.find((one) => dialOf(one) === dial) ?? null;
  const name = simple(text);
  if (!name) return null;
  return nicknames[name] ?? namesIn("en").get(name) ?? namesIn(language).get(name) ?? countryCodes.find((one) => simple(ownName(one)) === name) ?? null;
}

export const countryName = (code: CountryCode, language: string): string => countriesIn(language).find((one) => one.code === code)?.name ?? code;
export const flagOf = (code: CountryCode): string => `/flags/${code}.svg`;

const plain = (text: string) => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim();
/** How well a name fits what is being typed: 0 is the whole name, 9 is not at all. */
function rankOf(name: string, wanted: string): number {
  const text = plain(name);
  if (text === wanted) return 0;
  if (text.startsWith(wanted)) return 1;
  return text.split(/[\s(-]+/).some((word) => word.startsWith(wanted)) ? 2 : text.includes(wanted) ? 3 : 9;
}

/**
 * Finds countries by name, by code and by dial code, with or without the plus. When the language of the page has
 * no such name, the one at home counts, and the one in the languages the visitor reads: nobody has to know what
 * their own country is called here.
 */
export function findCountries(list: readonly Country[], query: string, spoken: readonly string[] = []): readonly Country[] {
  const wanted = plain(query);
  if (!wanted) return list;
  const number = latinDigits(wanted);
  const digits = number.replace(/^(\+|00)/, "").replace(/\D/g, "");
  if (/^[+\d\s()-]+$/.test(number)) return digits ? list.filter(({ dial }) => dial.startsWith(digits)).sort((a, b) => a.dial.length - b.dial.length) : list;
  const pick = (namesOf: (country: Country) => readonly string[]) =>
    list
      .map((country) => ({ country, at: country.code.toLowerCase() === wanted ? 0 : Math.min(...namesOf(country).map((name) => rankOf(name, wanted))) }))
      .filter(({ at }) => at < 9)
      .sort((a, b) => a.at - b.at)
      .map(({ country }) => country);
  const found = pick(({ name }) => [name]);
  if (found.length) return found;
  const others = spoken.map((language) => new Map(countriesIn(language).map(({ code, name }) => [code, name])));
  return pick(({ code }) => [ownName(code), ...others.map((names) => names.get(code) ?? "")].filter(Boolean));
}
