import { type CountryCode as LibraryCountry, parseDigits, parsePhoneNumberFromString, validatePhoneNumberLength } from "libphonenumber-js/max";
import { type CountryCode, dialOf } from "./countries";

/**
 * Phone numbers as people write them, and as a link needs them. The rules of every country come
 * from libphonenumber; "valid" means that the number fits the plan of its country, not that
 * somebody answers there.
 */
export type PhoneStatus = "empty" | "valid" | "possible" | "invalid";
export type PhoneResult = {
  status: PhoneStatus;
  /** Digits with the country code and nothing else: what wa.me wants. */
  digits: string;
  international: string;
  national: string;
  /** Read from the number; it differs from the chosen one when somebody types +44 with France chosen. */
  country?: CountryCode;
  /** An English text of the app that says what is the matter. */
  message: string;
};

export const noPhone: PhoneResult = { status: "empty", digits: "", international: "", national: "", message: "" };

const lengths: Record<string, string> = {
  TOO_SHORT: "This number looks too short.",
  TOO_LONG: "This number looks too long.",
  INVALID_LENGTH: "This number has an unexpected length.",
  INVALID_COUNTRY: "Country code not recognised.",
  NOT_A_NUMBER: "Enter digits only.",
};

/**
 * Anything before the first digit or plus is left out ("tel:", an opening bracket, the invisible
 * direction marks of a number copied from a phone), "00" becomes "+", and Arabic, Persian and
 * full-width digits are read as digits.
 */
export function cleanPhoneInput(raw: string): string {
  const lead = raw.replace(/^[^\p{Nd}+＋]+/u, "");
  const digits = parseDigits(lead);
  if (/^[+＋]/.test(lead)) return `+${digits}`;
  return digits.startsWith("00") ? `+${digits.slice(2)}` : digits;
}

/** Reads a number. With "+" or "00" in front it names its own country, otherwise the given one counts. */
export function analyzePhone(raw: string, chosen: CountryCode): PhoneResult {
  const country = chosen as LibraryCountry;
  const cleaned = cleanPhoneInput(raw);
  if (!cleaned || cleaned === "+") return noPhone;
  // A spreadsheet writes a long number as "4.47912E+11"; the digits left over are not the real number.
  if (/\d(?:[.,]\d+)?e\+?\d+\s*$/i.test(raw)) {
    return { ...noPhone, status: "invalid", message: "A spreadsheet shortened this number (like 4.47E+11). Format the column as text and export again." };
  }

  const abroad = cleaned.startsWith("+");
  const dial = dialOf(chosen);
  let parsed = abroad ? parsePhoneNumberFromString(cleaned) : parsePhoneNumberFromString(cleaned, country);
  if (abroad && !/^[^\p{Nd}+＋]*[+＋]/u.test(raw) && !parsed?.isValid()) {
    // "00…" was read as "+…", but some codes for dialling out are longer (0011 in Australia, 001 in Thailand).
    // The library knows the one of the chosen country.
    const dialled = parsePhoneNumberFromString(`00${cleaned.slice(1)}`, country);
    if (dialled?.isValid()) parsed = dialled;
  } else if (!abroad && cleaned.startsWith(dial)) {
    // Digits copied out of a link ("491701234567") carry the country code without a plus. That reading counts
    // when it is a valid number: otherwise the code is there twice and still called valid.
    const whole = parsePhoneNumberFromString(`+${cleaned}`);
    if (whole?.isValid() && whole.countryCallingCode === dial) parsed = whole;
  }

  const length = () => {
    const found = abroad ? validatePhoneNumberLength(cleaned) : validatePhoneNumberLength(cleaned, country);
    return found ? lengths[found] : undefined;
  };
  if (!parsed) return { ...noPhone, status: "invalid", digits: abroad ? cleaned.slice(1) : "", message: length() ?? "Enter a valid phone number." };

  const base = {
    digits: parsed.number.replace(/\D/g, ""),
    international: parsed.formatInternational(),
    national: parsed.formatNational(),
    // Several countries share a code (+44 is also Guernsey, +1 also Canada). The choice stays when the code fits.
    country: parsed.countryCallingCode === dial ? chosen : parsed.country,
  };
  if (parsed.isValid()) return { ...base, status: "valid", message: "Valid number format" };
  if (parsed.isPossible()) return { ...base, status: "possible", message: "Length looks right, but this number doesn't match a known pattern. Double-check it." };
  return { ...base, status: "invalid", message: length() ?? "This doesn't look like a valid number." };
}

export const isUsable = (result: Pick<PhoneResult, "status">): boolean => result.status === "valid" || result.status === "possible";
