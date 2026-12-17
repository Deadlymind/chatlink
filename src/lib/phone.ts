import {
  getCountryCallingCode,
  parsePhoneNumberFromString,
  validatePhoneNumberLength,
  type CountryCode,
} from "libphonenumber-js/max";

export type PhoneStatus = "empty" | "valid" | "possible" | "invalid";

export type PhoneResult = {
  status: PhoneStatus;
  /** Digits only, including country calling code — the format wa.me expects. */
  digits: string;
  /** E.164 form, e.g. +14155552671 */
  e164: string;
  international: string;
  national: string;
  /** Country detected from the number (may differ from the selected one if the user typed +XX). */
  country?: CountryCode;
  message: string;
};

const EMPTY: PhoneResult = {
  status: "empty",
  digits: "",
  e164: "",
  international: "",
  national: "",
  message: "",
};

const LENGTH_MESSAGES: Record<string, string> = {
  TOO_SHORT: "This number looks too short.",
  TOO_LONG: "This number looks too long.",
  INVALID_LENGTH: "This number has an unexpected length.",
  INVALID_COUNTRY: "Country code not recognised.",
  NOT_A_NUMBER: "Enter digits only.",
};

/** Normalise user input: "00" international prefix becomes "+", stray characters are dropped. */
export function cleanPhoneInput(raw: string): string {
  let value = raw.trim();
  if (value.startsWith("00")) value = "+" + value.slice(2);
  const hasPlus = value.startsWith("+");
  const digits = value.replace(/\D/g, "");
  return hasPlus ? `+${digits}` : digits;
}

/**
 * Parse a phone number typed by the user. If the input starts with "+" (or "00"),
 * the country is detected from it; otherwise the selected country is used.
 *
 * Note: a "valid" result only means the number matches the numbering plan for its
 * country. It does not (and cannot) confirm that a WhatsApp account exists.
 */
export function analyzePhone(raw: string, country: CountryCode): PhoneResult {
  const cleaned = cleanPhoneInput(raw);
  if (!cleaned || cleaned === "+") return EMPTY;

  const isInternational = cleaned.startsWith("+");
  const parsed = isInternational
    ? parsePhoneNumberFromString(cleaned)
    : parsePhoneNumberFromString(cleaned, country);

  if (!parsed) {
    const lengthIssue = isInternational
      ? validatePhoneNumberLength(cleaned)
      : validatePhoneNumberLength(cleaned, country);
    return {
      ...EMPTY,
      status: "invalid",
      message: (lengthIssue && LENGTH_MESSAGES[lengthIssue]) || "Enter a valid phone number.",
    };
  }

  const digits = parsed.number.replace(/\D/g, "");
  // Several regions share a calling code (e.g. +44 for GB, GG, JE, IM; +1 for US, CA…).
  // Keep the user's choice when the code matches, so we don't relabel a UK mobile as Guernsey.
  const sameCode = parsed.countryCallingCode === getCountryCallingCode(country);
  const base = {
    digits,
    e164: parsed.number,
    international: parsed.formatInternational(),
    national: parsed.formatNational(),
    country: sameCode ? country : parsed.country,
  };

  if (parsed.isValid()) {
    return { ...base, status: "valid", message: "Valid number format" };
  }
  if (parsed.isPossible()) {
    return {
      ...base,
      status: "possible",
      message: "Length looks right, but this number doesn't match a known pattern. Double-check it.",
    };
  }
  const lengthIssue = isInternational
    ? validatePhoneNumberLength(cleaned)
    : validatePhoneNumberLength(cleaned, country);
  return {
    ...base,
    status: "invalid",
    message: (lengthIssue && LENGTH_MESSAGES[lengthIssue]) || "This doesn't look like a valid number.",
  };
}

export function isUsablePhone(result: PhoneResult) {
  return result.status === "valid" || result.status === "possible";
}
