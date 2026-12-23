import { type CountryCode as LibraryCountry, parsePhoneNumberFromString, validatePhoneNumberLength } from "libphonenumber-js/max";
import { type CountryCode, dialOf } from "./countries";
import { latinDigits } from "./digits";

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
  /** Where the number itself is from, as far as it says so: +1 416 is Canada, whatever was chosen. */
  region?: CountryCode;
  /** A number for a telephone on a wall. WhatsApp only works with it in its app for businesses. */
  landline?: boolean;
  /** An English text of the app that says what is the matter. */
  message: string;
  /** The same for a number that makes a link, but one to look at twice. */
  doubt?: string;
};

export const noPhone: PhoneResult = { status: "empty", digits: "", international: "", national: "", message: "" };
const refused = (message: string, digits = ""): PhoneResult => ({ ...noPhone, status: "invalid", digits, message });

const lengths: Record<string, string> = {
  TOO_SHORT: "This number looks too short.",
  TOO_LONG: "This number looks too long.",
  INVALID_LENGTH: "This number has an unexpected length.",
  INVALID_COUNTRY: "Country code not recognised.",
  NOT_A_NUMBER: "Enter digits only.",
};

/** "491701234567.0", as programs write a whole number that they keep as a decimal. The last zero is no digit of it. */
const asDecimal = /^(\+?\d{7,}|\+?\d{1,3}(?:,\d{3}){2,}(?=\.)|\+?\d{1,3}(?:\.\d{3}){2,}(?=,))[.,]0{1,2}$/;

/**
 * Anything before the first digit or plus is left out ("tel:", an opening bracket, the invisible
 * direction marks of a number copied from a phone), "00" becomes "+", and digits of every script
 * are read as digits.
 */
export function cleanPhoneInput(raw: string): string {
  const lead = latinDigits(raw)
    .replace(/^[^\d+]+/, "")
    .trimEnd()
    .replace(asDecimal, "$1");
  const digits = lead.replace(/\D/g, "");
  if (lead.startsWith("+")) return `+${digits}`;
  return digits.startsWith("00") ? `+${digits.slice(2)}` : digits;
}

/** "0171 1234567, 030 123456": read in one go, two numbers make a third one that belongs to somebody else. */
function isTwo(text: string): boolean {
  const several = (parts: string[], least: number) => parts.filter((part) => part.replace(/\D/g, "").length >= least).length > 1;
  return several(text.split(/[;,|\r\n]/), 5) || several(text.split(/\/(?=\s*[+0])/), 7) || /\/\s*[-–]\s*\d/.test(text);
}

/**
 * Mexico has dropped the 1 before its mobiles. WhatsApp goes on showing it: "+52 1 55 …", and so it stands in links.
 * The ten digits behind it, when a number is written that way.
 */
function mexican(cleaned: string, number: ReturnType<typeof parsePhoneNumberFromString>): string | undefined {
  const ten = /521(\d{10})$/.exec(cleaned)?.[1];
  return ten && number?.countryCallingCode === "52" && number.nationalNumber === `1${ten}` ? ten : undefined;
}

/** Reads a number. With "+" or "00" in front it names its own country, otherwise the given one counts. */
export function analyzePhone(raw: string, chosen: CountryCode): PhoneResult {
  const country = chosen as LibraryCountry;
  const plain = latinDigits(raw);
  // What people in Mexico dialled before their mobiles until 2019, and still have in their lists.
  const cleaned = chosen === "MX" ? cleanPhoneInput(raw).replace(/^(?:01|04[45])(?=\d{10}$)/, "") : cleanPhoneInput(raw);
  if (!/\d/.test(cleaned)) return /\p{L}/u.test(plain) ? refused(lengths.NOT_A_NUMBER) : noPhone;
  // A spreadsheet writes a long number as "4.47912E+11"; the digits left over are not the real number.
  if (/\d(?:[.,]\d+)?e\+?\d+\s*$/i.test(plain)) return refused("A spreadsheet shortened this number (like 4.47E+11). Format the column as text and export again.");
  if (isTwo(plain)) return refused("These are two numbers. Keep one of them.");
  // Letters between digits or right behind one: an extension, a note, an O instead of a 0. Without them the rest
  // would look like a whole number. The same goes for an O, I or l in the place of the first digit.
  if (/\d[^\d]*\p{L}[^\d]*\d|\d\p{L}|(?:^|[^\p{L}])[OoIl]\d/u.test(plain)) return refused(lengths.NOT_A_NUMBER);

  const abroad = cleaned.startsWith("+");
  const dial = dialOf(chosen);
  let parsed = abroad ? parsePhoneNumberFromString(cleaned) : parsePhoneNumberFromString(cleaned, country);
  if (abroad && !/^[^\d+]*\+/.test(plain)) {
    // "00…" was read as "+…", but some codes for dialling out are longer (0011 in Australia, 001 in Thailand).
    // The library knows the one of the chosen country. When both readings are numbers, only the owner can tell.
    const dialled = parsePhoneNumberFromString(`00${cleaned.slice(1)}`, country);
    if (dialled?.isValid() && dialled.number !== parsed?.number) {
      if (parsed?.isValid()) return refused("This number can be read in two ways. Write it with + and the country code.");
      parsed = dialled;
    }
  } else if (!abroad && cleaned.startsWith(dial)) {
    // Digits copied out of a link ("491701234567") carry the country code without a plus. That reading counts
    // when it is a valid number: otherwise the code is there twice and still called valid.
    const whole = parsePhoneNumberFromString(`+${cleaned}`);
    if ((whole?.isValid() || mexican(cleaned, whole)) && whole?.countryCallingCode === dial) parsed = whole;
  }
  const ten = mexican(cleaned, parsed);
  if (ten) {
    const now = analyzePhone(`+52${ten}`, chosen);
    if (now.status === "valid") return { ...now, digits: `521${ten}`, international: now.international.replace("+52", "+52 1") };
  }

  const length = () => {
    const found = abroad ? validatePhoneNumberLength(cleaned) : validatePhoneNumberLength(cleaned, country);
    return found ? lengths[found] : undefined;
  };
  if (!parsed) return refused(length() ?? "Enter a valid phone number.", abroad ? cleaned.slice(1) : "");

  const base = {
    digits: parsed.number.replace(/\D/g, ""),
    international: parsed.formatInternational(),
    national: parsed.formatNational(),
    // Several countries share a code (+44 is also Guernsey, +1 also Canada). The choice stays when the code fits.
    country: parsed.countryCallingCode === dial ? chosen : parsed.country,
    region: parsed.country,
  };
  if (parsed.isValid()) {
    const landline = parsed.getType() === "FIXED_LINE";
    // Landlines and mobiles have the same digits there. Only the 9 tells WhatsApp that it is a mobile.
    const doubt = landline && base.digits.startsWith("54") ? { doubt: "Fine for a landline. A mobile in Argentina needs a 9 after +54." } : {};
    return { ...base, landline, status: "valid", message: "Valid number format", ...doubt };
  }
  if (parsed.isPossible()) {
    const message = "Length looks right, but this number doesn't match a known pattern. Double-check it.";
    return { ...base, status: "possible", message, doubt: message };
  }
  return { ...base, status: "invalid", message: length() ?? "This doesn't look like a valid number." };
}

/**
 * The country to choose after a number was typed: "+49 …" brings Germany along. One that is only right as seen from the
 * country chosen before leaves it alone: Americans dial out with 011, Australians with 0011, and nobody else does.
 */
export function countryAfter(raw: string, chosen: CountryCode): CountryCode {
  const { status, country, digits } = analyzePhone(raw, chosen);
  if (status !== "valid" || !country || country === chosen) return chosen;
  return analyzePhone(raw, country).digits === digits ? country : chosen;
}
