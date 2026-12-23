import type { CountryCode } from "./countries";
import { latinDigits } from "./digits";
import type { PhoneResult } from "./phone";
import { buildWaLink, tidyMessage } from "./whatsapp";

/**
 * Reads a chat link the way somebody typed, copied or generated it, says what is wrong with it,
 * and writes it again the way it should have been.
 */
export type Part = "address" | "number" | "words" | "rest";
export type Piece = { part: Part; text: string };
export type Kind = "chat" | "number" | "share" | "code" | "group" | "channel" | "catalogue" | "elsewhere" | "nothing";
export type Fault = {
  id: string;
  /** Grave: the chat does not open, or opens with the wrong words. */
  grave: boolean;
  /** An English text of the app; the values stand in {braces}. */
  text: string;
  values?: Record<string, string>;
};
/** What the clean version cannot settle by itself. */
const open = new Set(["gap", "placeholder", "invalid", "possible", "missing", "country", "many", "shortener"]);
export const needsYou = (fault: Fault): boolean => open.has(fault.id);

export type Reading = {
  kind: Kind;
  /** The link as it was found, cut into its parts. */
  pieces: Piece[];
  /** The number as it stands there. */
  number: string;
  phone: PhoneResult | null;
  message: string;
  faults: Fault[];
  /** The number has no country code. Which country it belongs to only its owner knows. */
  needsCountry: boolean;
  clean: string | null;
};

const start = /(?<![\w.-])(?:(?:https?|whatsapp|intent):\/{0,2}|\/\/)?(?:(?:www\.)?wa\.me(?=$|[\s/?&#:])|(?:[a-z0-9-]+\.)?whatsapp\.com(?=$|[\s/?&#:])|(?:(?<=whatsapp:\/\/|intent:\/\/)send))/i;
/** What generators hang on that WhatsApp does not need. */
const idle = /^(?:type|app_absent|lang|source|data|deep_link|entry_point|_rdr|abid|fbclid|gclid|igshid|mc_[a-z]+|utm_[a-z]+)$/i;
/** Names that look right and mean nothing to WhatsApp. */
const almostText = /^(?:message|msg|txt|body|mensaje|mensagem|texte|nachricht)$/i;
const almostPhone = /^(?:number|tel|to|mobile|whatsapp|phonenumber|phone_number)$/i;
const invisible = /[\u00ad\u034f\u061c\u200b-\u200f\u202a-\u202e\u2060-\u2069\ufeff]/g;
const shown = (text: string, most = 28) => {
  const signs = Array.from(text.replace(/\s+/g, " ").trim());
  return signs.length > most ? `${signs.slice(0, most - 1).join("")}…` : signs.join("");
};

type Decoded = { text: string; broken: boolean; old: boolean };
/** Percent codes back into letters, also when some of them are wrong. */
function decode(raw: string): Decoded {
  let broken = false;
  let old = false;
  const text = raw.replace(/(?:%[0-9a-f]{2})+/gi, (run) => {
    try {
      return decodeURIComponent(run);
    } catch {
      // Not UTF-8: letters in the encoding of old Windows programs, or half a letter.
      old = true;
      const bytes = Uint8Array.from(run.match(/[0-9a-f]{2}/gi) ?? [], (pair) => Number.parseInt(pair, 16));
      return new TextDecoder("windows-1252").decode(bytes);
    }
  });
  if (/%(?![0-9a-f]{2})/i.test(raw)) broken = true;
  return { text, broken, old };
}

/** Finds the link in what was pasted: a whole message, a piece of HTML, or the link alone. */
export function findLink(pasted: string): { link: string; html: boolean } | null {
  const found = start.exec(pasted);
  if (!found) return null;
  const before = pasted.slice(0, found.index);
  const rest = pasted.slice(found.index);
  const quote = /(?:href|src|action|content)\s*=\s*(["'])\s*$/i.exec(before)?.[1];
  if (quote) return { link: rest.split(quote)[0].replaceAll("&amp;", "&").replaceAll("&#39;", "'").replaceAll("&quot;", '"').trim(), html: true };
  // Alone in the field: everything belongs to it, also spaces that should have been written in code.
  if (!before.replace(/[\s"'“”<([]/g, "")) return { link: rest.replace(/[\s"'”>\])]+$/, ""), html: false };
  // In the middle of a text: up to the next space, except inside a number.
  const [head] = /^[^\s?]*\/\+?[\d\s()./-]*\d(?=\?|\s|$)[^\s<>"]*/.exec(rest) ?? /^[^\s<>"]+/.exec(rest) ?? [""];
  return { link: head.replace(/[.,;:!)\]]+$/, ""), html: false };
}

type Analyze = (raw: string, country: CountryCode) => PhoneResult;

/** Another way to read a number that does not work as it stands: without a zero that people say but do not dial. */
function repaired(raw: string, digits: string, country: CountryCode, analyze: Analyze): { phone: PhoneResult; fault: Fault } | null {
  const valid = (text: string) => {
    const result = analyze(text, country);
    return result.status === "valid" ? result : null;
  };
  const zero = /^[^\d]*\d{1,3}[^\d]*\(0\)/.test(raw) ? valid(`+${digits.replace(/^(\d{1,3}?)0/, "$1")}`) : null;
  if (zero) return { phone: zero, fault: { id: "trunk", grave: true, text: "The zero in brackets is only for calls within the country. In the link it makes a wrong number." } };
  for (const length of [1, 2, 3]) {
    if (digits[length] !== "0") continue;
    const without = valid(`+${digits.slice(0, length)}${digits.slice(length + 1)}`);
    if (without && without.digits.startsWith(digits.slice(0, length))) return { phone: without, fault: { id: "trunk", grave: true, text: "There is a zero after the country code. It is only for calls within the country and makes a wrong number here." } };
  }
  return null;
}

export function readLink(pasted: string, country: CountryCode, analyze: Analyze): Reading {
  const nothing: Reading = { kind: "nothing", pieces: [], number: "", phone: null, message: "", faults: [], needsCountry: false, clean: null };
  const found = findLink(pasted);
  if (!found) {
    const bare = pasted.replace(invisible, "").trim();
    if (/^(?:tel:)?[+＋(]?[\p{Nd}\s().\-/]{6,24}$/u.test(bare)) {
      const phone = analyze(bare, country);
      const usable = phone.status === "valid" || phone.status === "possible";
      return { ...nothing, kind: "number", pieces: [{ part: "number", text: bare }], number: bare, phone, clean: usable ? buildWaLink(phone.digits) : null, faults: usable ? [] : [{ id: "invalid", grave: true, text: phone.message }] };
    }
    const other = /(?:https?:\/\/)?(?:[a-z0-9-]+\.)+[a-z]{2,}(?:\/\S*)?/i.exec(pasted.trim())?.[0];
    if (!other || !/[/.]/.test(other)) return nothing;
    const short = /^(?:https?:\/\/)?(?:www\.)?(?:wa\.link|walink\.co|bit\.ly|tinyurl\.com|t\.ly|cutt\.ly|rebrand\.ly|is\.gd|goo\.gl|t\.co|ow\.ly|shorturl\.at)\b/i.test(other);
    return { ...nothing, kind: "elsewhere", pieces: [{ part: "address", text: other }], faults: short ? [{ id: "shortener", grave: false, text: "A short link of another service. Where it leads, only that service knows; when it closes, every printed code dies with it." }] : [] };
  }

  const { link } = found;
  const faults: Fault[] = [];
  const say = (id: string, grave: boolean, text: string, values?: Record<string, string>) => {
    if (!faults.some((fault) => fault.id === id)) faults.push({ id, grave, text, values });
  };
  const scheme = /^([a-z]+):/i.exec(link)?.[1].toLowerCase() ?? "";
  const afterScheme = link.replace(/^(?:[a-z]+:)?\/{0,2}/i, "");
  const app = scheme === "whatsapp" || scheme === "intent";
  const [host] = /^[^/?#&\s:]*/.exec(afterScheme) as RegExpExecArray;
  const where = app ? "app" : host.toLowerCase().replace(/^www\./, "");
  const headLength = link.length - afterScheme.length + (app ? 0 : host.length);
  let rest = link.slice(headLength);
  if (app) rest = `/${rest}`;

  // Places that are not a chat with a number.
  const path = rest.split(/[?#&]/)[0];
  const special = (kind: Kind): Reading => ({ ...nothing, kind, pieces: [{ part: "address", text: link }], faults });
  if (where === "chat.whatsapp.com") return special("group");
  if (where === "whatsapp.com" && /^\/channel\//i.test(path)) return special("channel");
  if (where === "wa.me" && /^\/(?:c|p)\//i.test(path)) return special("catalogue");
  if (where === "wa.me" && /^\/(?:message|qr|j)\//i.test(path)) return special("code");
  if (where === "whatsapp.com" && !/^\/send\b/i.test(path)) return special("elsewhere");
  if (!["wa.me", "api.whatsapp.com", "web.whatsapp.com", "whatsapp.com", "app"].includes(where)) return special("elsewhere");

  if (!scheme) say("scheme", false, "It starts without https://. In a mail or a document that is often plain text and cannot be tapped.");
  if (scheme === "http") say("http", false, "It starts with http instead of https and takes a detour before the chat opens.");
  if (app) say("app", true, "This address only works where the app is installed. Everybody else sees an error or nothing at all.");
  if (where === "web.whatsapp.com") say("web", true, "This is the address for computers. On a phone it does not lead into the app.");
  if (where === "api.whatsapp.com" || where === "whatsapp.com") say("long", false, "This is the long form. It works, but the short one makes a coarser QR code that scans more easily.");

  // From here on: the number, then the words, whichever way they are written.
  const pieces: Piece[] = [];
  let numberRaw = "";
  let query = "";
  let head = link.slice(0, headLength);
  if (where === "wa.me") {
    const body = /^\/*/.exec(rest)?.[0] ?? "";
    head += body;
    rest = rest.slice(body.length);
    const cut = rest.search(/[?#]|&(?=[a-z_]+=)/i);
    numberRaw = cut < 0 ? rest : rest.slice(0, cut);
    query = cut < 0 ? "" : rest.slice(cut);
    if (query.startsWith("&")) say("question", true, "In front of the words stands & instead of ?. That makes the number unreadable.");
  } else {
    const cut = rest.search(/[?#]/);
    head += app ? rest.slice(1, cut < 0 ? undefined : cut) : cut < 0 ? rest : rest.slice(0, cut);
    query = cut < 0 ? "" : rest.slice(cut);
    const inPath = /\/(\+?[\d\s()-]{6,})\/?$/.exec(head)?.[1];
    if (inPath) {
      say("path", true, "The long form wants the number behind phone=. Like this it opens the start page of WhatsApp.");
      numberRaw = inPath;
      head = head.slice(0, head.lastIndexOf(inPath));
    }
  }
  if (app) query = query.replace(/#Intent;.*$/i, "");
  pieces.push({ part: "address", text: head });
  if (numberRaw) pieces.push({ part: "number", text: numberRaw });

  // The query, sign by sign, so that a stray & or # is noticed instead of cutting the words.
  let wordsRaw: string | null = null;
  let inWords = false;
  for (const [token] of query.matchAll(/[?&#][^&#]*/g)) {
    const [, name = "", value] = /^[?&#]([^=]*)(?:=([\s\S]*))?$/.exec(token) ?? [];
    const lead = value === undefined ? token : token.slice(0, token.length - value.length);
    const known = value !== undefined && /^[a-z_]+$/i.test(name) && !token.startsWith("#");
    if (known && /^text$/i.test(name)) {
      if (wordsRaw !== null) {
        say("twice", true, "text= stands in it twice. Only one of the two counts, and not everywhere the same one.");
        pieces.push({ part: "rest", text: token });
        inWords = false;
        continue;
      }
      wordsRaw = value;
      inWords = true;
      pieces.push({ part: "words", text: token });
    } else if (known && /^phone$/i.test(name)) {
      pieces.push({ part: "address", text: lead });
      if (value) pieces.push({ part: "number", text: value });
      numberRaw ||= value;
      inWords = false;
    } else if (known && almostText.test(name) && wordsRaw === null) {
      say("name", true, "WhatsApp only knows text=. What stands behind {name}= is ignored, and the chat opens without words.", { name });
      wordsRaw = value;
      inWords = true;
      pieces.push({ part: "words", text: token });
    } else if (known && almostPhone.test(name) && !numberRaw) {
      say("phoneName", true, "WhatsApp only knows phone=. The number behind {name}= is ignored.", { name });
      numberRaw = value;
      pieces.push({ part: "address", text: lead }, { part: "number", text: value });
      inWords = false;
    } else if (known && idle.test(name)) {
      say("idle", false, "Extra details such as {name}= mean nothing to the chat. They only make the link longer and the code finer.", { name });
      pieces.push({ part: "rest", text: token });
      inWords = false;
    } else if (inWords && wordsRaw !== null) {
      // Belongs to the words, only its sign was not written in code.
      if (token.startsWith("&")) say("and", true, "The & in the words is not written in code. The customer only gets “{words}”.", { words: shown(decode(wordsRaw.replaceAll("+", " ")).text) });
      else if (token.startsWith("#")) say("hash", true, "The # in the words is not written in code. The customer only gets “{words}”.", { words: shown(decode(wordsRaw.replaceAll("+", " ")).text) });
      wordsRaw += token;
      pieces[pieces.length - 1].text += token;
    } else {
      if (token.length > 1) say("unknown", false, "“{part}” means nothing to WhatsApp.", { part: shown(token.slice(1)) });
      pieces.push({ part: "rest", text: token });
    }
  }

  // The number.
  const written = decode(numberRaw).text;
  if (/[a-z]/i.test(written.replace(invisible, "")) && where === "wa.me") {
    if (/^[\dx]+$/i.test(written) || /number|phone|digits|numero|nummer/i.test(written)) say("placeholder", true, "Where the number should be, there is still “{number}”.", { number: shown(written) });
    else return { ...special("code"), pieces };
  }
  const plain = latinDigits(written);
  const digits = plain.replace(/\D/g, "");
  let phone: PhoneResult | null = null;
  let needsCountry = false;
  if (digits) {
    if (/(?![0-9])\p{Nd}/u.test(written)) say("script", true, "The number is written in digits of another script. In a link only 0 to 9 count.");
    const extra = [...new Set(plain.replace(invisible, "").replace(/[\d\sa-z/]/gi, ""))];
    if (invisible.test(written)) say("invisible", true, "Invisible signs stand around the number, as they come along when it is copied from a contact.");
    invisible.lastIndex = 0;
    if (extra.length) say("signs", false, "The number carries signs that do not belong into a link: {signs}", { signs: extra.join(" ") });
    if (/\S\s+\S/.test(written.replace(invisible, "").trim())) say("spaces", true, "There are spaces in the number. Pasted into a message, the link ends at the first one.");
    if (digits.startsWith("00")) {
      say("exit", true, "The number starts with 00. That is for dialling and not part of the number.");
      phone = analyze(`+${digits.slice(2)}`, country);
    } else if (digits.startsWith("0")) {
      needsCountry = true;
      say("country", true, "The number starts with 0, so its country code is missing. Choose the country and it is put in.");
      phone = analyze(digits, country);
    } else {
      phone = analyze(`+${digits}`, country);
      if (phone.status !== "valid") {
        const better = repaired(plain, digits, country, analyze);
        const local = better ? null : analyze(digits, country);
        if (better) {
          phone = better.phone;
          faults.push(better.fault);
        } else if (local?.status === "valid") {
          needsCountry = true;
          phone = local;
          say("country", true, "The country code is missing. Choose the country and it is put in.");
        }
      }
    }
    if (phone.status === "invalid") say("invalid", true, phone.message);
    else if (phone.status === "possible") say("possible", false, phone.message);
  }

  // The words.
  let message = "";
  if (wordsRaw !== null) {
    let raw: string = wordsRaw;
    if (/[ \n\t]/.test(raw)) say("blank", true, "The words contain plain spaces. Pasted into a message, the link ends at the first one.");
    if (/\+/.test(raw) && !/%20| /.test(raw)) {
      say("plus", false, "Spaces are written as +. Some phones then show the plus signs instead.");
      raw = raw.replaceAll("+", " ");
    }
    let { text, broken, old } = decode(raw);
    if (broken) say("percent", true, "A % stands alone in the words. It has to be written as %25, otherwise the words may not arrive.");
    if (old) say("old", true, "Some letters are written in an old encoding. The customer would see question marks or odd signs.");
    for (let round = 0; round < 2 && /%(?:20|0A|0D|2[1-9A-F]|3[AF]|C[23]|D[0-9A-B]|E[0-9A-F]|F0)/i.test(text); round += 1) {
      say("double", true, "The words were put into code twice. The customer would read “{words}”.", { words: shown(text) });
      ({ text, broken, old } = decode(text));
    }
    message = tidyMessage(text);
    const gap = /\{[\p{L}\p{N}_ ]{1,30}\}|\[[\p{L}_ ]{2,30}\]|<[\p{L}_ ]{2,30}>/u.exec(message)?.[0];
    if (gap) say("gap", true, "There is still a gap to fill: {gap}", { gap });
    if (!message) say("empty", false, "text= stands there without any words.");
    else if (message.length > 1000) say("many", false, "The words are {count} letters long. As a QR code that becomes very fine.", { count: String(message.length) });
  }

  if (!digits) {
    const share = message !== "" && !faults.some(({ id }) => id === "placeholder");
    if (!share) say("missing", true, "There is no number in it. WhatsApp then asks whom to write to.");
    return { kind: share ? "share" : "chat", pieces, number: written, phone: null, message, faults, needsCountry: false, clean: share ? `https://wa.me/${buildWaLink("", message).slice("https://wa.me/".length)}` : null };
  }
  const usable = phone !== null && (phone.status === "valid" || phone.status === "possible");
  return { kind: "chat", pieces, number: written, phone, message, faults: faults.sort((a, b) => Number(b.grave) - Number(a.grave)), needsCountry, clean: usable && phone ? buildWaLink(phone.digits, message) : null };
}
