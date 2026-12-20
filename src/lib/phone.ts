import {
  getCountryCallingCode,
  parseDigits,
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

/**
 * Normalise user input: "00" international prefix becomes "+", stray characters are dropped.
 * Anything before the first digit or plus is ignored ("tel:", an opening bracket, the invisible
 * direction marks that come with a number copied from a phone), and Arabic-Indic, Persian and
 * full-width digits are read as digits.
 */
export function cleanPhoneInput(raw: string): string {
  const lead = raw.replace(/^[^\p{Nd}+＋]+/u, "");
  const digits = parseDigits(lead);
  if (/^[+＋]/.test(lead)) return `+${digits}`;
  return digits.startsWith("00") ? `+${digits.slice(2)}` : digits;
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
  // Excel writes a long number as "4.47912E+11"; the digits left over are not the real number.
  if (/\d(?:[.,]\d+)?e\+?\d+\s*$/i.test(raw)) {
    return {
      ...EMPTY,
      status: "invalid",
      message: "A spreadsheet shortened this number (like 4.47E+11). Format the column as text and export again.",
    };
  }

  const isInternational = cleaned.startsWith("+");
  let parsed = isInternational
    ? parsePhoneNumberFromString(cleaned)
    : parsePhoneNumberFromString(cleaned, country);
  const callingCode = getCountryCallingCode(country);
  if (isInternational && !/^[^\p{Nd}+＋]*[+＋]/u.test(raw) && !parsed?.isValid()) {
    // "00…" was read as "+…", but some exit codes are longer (0011 in Australia, 001 in Thailand). The
    // library knows the selected country's own code.
    const viaExitCode = parsePhoneNumberFromString(`00${cleaned.slice(1)}`, country);
    if (viaExitCode?.isValid()) parsed = viaExitCode;
  } else if (!isInternational && cleaned.startsWith(callingCode)) {
    // Digits copied from a wa.me link ("491701234567") carry the country code without a plus. Prefer that
    // reading when it is a valid number: otherwise the code is doubled and still called valid.
    const withCode = parsePhoneNumberFromString(`+${cleaned}`);
    if (withCode?.isValid() && withCode.countryCallingCode === callingCode) parsed = withCode;
  }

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
