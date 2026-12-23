import type { ButtonSettings, Person } from "@/lib/embed";
import type { CardSettings } from "@/lib/card";
import { type CountryCode, isCountryCode } from "@/lib/countries";
import { usualWeek } from "@/lib/hours";
import type { SavedLink } from "@/lib/links";
import { inLanguage, type Words, wordsOf } from "@/lib/templates";
import { defaultJob, type Job } from "@/print/pieces";
import { defaultLook, type QrLook } from "@/qr/draw";

/** What everybody starts with, what the classic design has stored, and how both come together. */

/** A number of its own for one tool. Without it, the number of the link counts. */
export type Own = { country: CountryCode; phone: string };
/** Fields marked here were written by the owner. The others are examples and follow the language of the page. */
type Example = { edited?: Record<string, boolean> };
export type ButtonWork = ButtonSettings & Example & { own: Own | null; message: string };
export type CardWork = CardSettings & Example & { own: Own | null };
/** Null as long as nobody has chosen a paper: then it is the one of the country. */
export type PrintWork = Omit<Job, "paper"> & { paper: Job["paper"] | null };

export const buttonSeed: ButtonWork = {
  own: null,
  message: "Hello! I have a question.",
  color: "#007a53",
  position: "right",
  size: "md",
  offset: 20,
  label: "Chat with us",
  showLabel: true,
  welcomeEnabled: true,
  agentName: "Support team",
  welcomeText: "Hi there 👋\nHow can we help you today?",
  welcomeDelay: 3,
  rememberDismiss: true,
  team: false,
  people: [],
  hours: false,
  zone: "",
  week: usualWeek,
  away: "We are closed right now. Write anyway: we answer on {day} from {time}.",
  hideClosed: false,
};

export const cardSeed: CardWork = {
  own: null,
  name: "Maria Santos",
  title: "Owner",
  company: "Santos Bakery",
  message: "Hi Maria! I'd like to place an order.",
  email: "",
  website: "",
  address: "",
  accent: "#007a53",
  theme: "light",
  showQr: true,
  buttonText: "Message on WhatsApp",
};

/** A field as it is shown: an untouched example in the language of the page, anything else as it was written. */
export function shown<T extends Example, K extends keyof T & string>(draft: T, seed: T, key: K): string {
  const value = draft[key];
  if (typeof value !== "string") return "";
  return isExample(draft, seed, key) ? inLanguage(value) : value;
}
/** True as long as nobody has written anything of their own there. */
export const isExample = <T extends Example, K extends keyof T & string>(draft: T, seed: T, key: K): boolean => !draft.edited?.[key] && draft[key] === seed[key];
export function changed<T extends Example>(draft: T, patch: Partial<T>): T {
  return { ...draft, ...patch, edited: { ...draft.edited, ...Object.fromEntries(Object.keys(patch).map((key) => [key, true])) } };
}

/**
 * The name of the business, as its card says it. Empty as long as nobody has written a card: then a phone shows
 * the number. What somebody calls a link ("Door sticker") is for the owner's eyes only and never stands here.
 */
export function shopName({ card }: Pick<Work, "card">): string {
  const own = (["company", "name"] as const).some((key) => !isExample(card, cardSeed, key));
  return own ? shown(card, cardSeed, "company").trim() || shown(card, cardSeed, "name").trim() : "";
}

/** Which part of the work a change belongs to: Undo only offers what can be seen on the page. */
export type Area = "number" | "words" | "keep" | "look" | "button" | "card" | "print";
export type Work = {
  area: Area;
  /** Null as long as nobody has chosen one: then the browser's own region is assumed. */
  country: CountryCode | null;
  phone: string;
  words: Words;
  label: string;
  folder: string;
  /** The saved link that is being changed. */
  editing: string | null;
  look: QrLook;
  button: ButtonWork;
  card: CardWork;
  print: PrintWork;
};

export const fresh: Work = { area: "words", country: null, phone: "", words: { text: "", template: "sample" }, label: "", folder: "", editing: null, look: defaultLook, button: buttonSeed, card: cardSeed, print: { ...defaultJob, paper: null } };

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value);
/** Takes over what has the same kind of value as the pattern. Whatever is missing or broken keeps the pattern's. */
function like<T extends object>(pattern: T, stored: unknown): T {
  if (!isObject(stored)) return pattern;
  const out: Record<string, unknown> = Object.fromEntries(Object.entries(pattern));
  for (const [key, usual] of Object.entries(pattern)) {
    const value = stored[key];
    if (typeof value === typeof usual && usual !== null && !isObject(usual) && Array.isArray(value) === Array.isArray(usual)) out[key] = value;
  }
  return out as T;
}
const flags = (stored: Record<string, unknown>): Record<string, boolean> => (isObject(stored.edited) ? Object.fromEntries(Object.entries(stored.edited).filter((entry): entry is [string, boolean] => typeof entry[1] === "boolean")) : {});
const ownFrom = ({ own }: Record<string, unknown>): Own | null => (isObject(own) && typeof own.phone === "string" && isCountryCode(own.country) ? { country: own.country, phone: own.phone } : null);
const oneOf = <T extends string>(value: unknown, list: readonly T[], usual: T): T => (list.includes(value as T) ? (value as T) : usual);

const person = (stored: unknown): Person[] => {
  if (!isObject(stored)) return [];
  const text = (value: unknown) => (typeof value === "string" ? value : "");
  return [{ name: text(stored.name), role: text(stored.role), phone: text(stored.phone), message: text(stored.message), country: isCountryCode(stored.country) ? stored.country : null }];
};

/** A button from storage, also one of the classic design, which knows neither people nor hours. */
export function readButton(stored: unknown): ButtonWork {
  if (!isObject(stored)) return buttonSeed;
  const button = like(buttonSeed, stored);
  return {
    ...button,
    own: ownFrom(stored),
    edited: flags(stored),
    position: oneOf(stored.position, ["right", "left"], "right"),
    size: oneOf(stored.size, ["sm", "md", "lg"], "md"),
    people: button.people.flatMap(person),
    week: button.week.length === 7 && button.week.every(Array.isArray) ? button.week : buttonSeed.week,
  };
}
export function readCard(stored: unknown): CardWork {
  if (!isObject(stored)) return cardSeed;
  return { ...like(cardSeed, stored), own: ownFrom(stored), edited: flags(stored), theme: oneOf(stored.theme, ["light", "dark"], "light") };
}

/** Work as it comes out of the drawer. */
export function readWork(stored: unknown): Work {
  if (!isObject(stored)) return fresh;
  const words = isObject(stored.words) ? stored.words : {};
  const work = like(fresh, stored);
  return {
    ...work,
    country: isCountryCode(stored.country) ? stored.country : null,
    editing: typeof stored.editing === "string" ? stored.editing : null,
    words: {
      text: typeof words.text === "string" ? words.text : "",
      ...(typeof words.template === "string" ? { template: words.template } : {}),
      ...(typeof words.base === "string" && isObject(words.fills) ? { base: words.base, fills: words.fills as Record<string, string> } : {}),
    },
    look: like(defaultLook, stored.look),
    print: readPrint(stored.print),
    button: readButton(stored.button),
    card: readCard(stored.card),
  };
}
function readPrint(stored: unknown): PrintWork {
  if (!isObject(stored)) return fresh.print;
  const text = (value: unknown) => (typeof value === "string" ? value : null);
  return { ...like(defaultJob, stored), headline: text(stored.headline), line: text(stored.line), paper: stored.paper === "A4" || stored.paper === "Letter" ? stored.paper : null };
}

/**
 * The saved link that is open here was changed somewhere else: on My links, in another tab, in the classic design.
 * What nobody has changed here goes along. Otherwise "Save changes" would bring the old name back.
 */
export function followed(work: Work, before: SavedLink, after: SavedLink): Partial<Work> {
  const [was, is] = [before.folder ?? "", after.folder ?? ""];
  return {
    ...(after.label !== before.label && work.label.trim() === before.label ? { label: after.label } : {}),
    ...(is !== was && work.folder.trim() === was ? { folder: is } : {}),
    ...(after.message !== before.message && wordsOf(work.words) === before.message ? { words: { text: after.message } } : {}),
    ...(after.digits !== before.digits && work.phone.trim() === before.phoneInput ? { phone: after.phoneInput, country: after.country } : {}),
  };
}

/** Button and card of the classic design, each under a name of its own. This design reads them and never writes there. */
export const classicPart = { button: "chatlink:button:v1", card: "chatlink:card:v1" } as const;
export type Part = keyof typeof classicPart;
/** What the classic design starts with, where it differs. */
const classicSeed = { button: { ...buttonSeed, color: "#1fa855", showLabel: false }, card: { ...cardSeed, accent: "#1fa855" } } as const;

const flat = (value: unknown): string => JSON.stringify(value) ?? "";
/** Has somebody changed anything compared to what everybody starts with? */
function differs(stored: Record<string, unknown>, seed: ButtonWork | CardWork): boolean {
  const marked = Object.values(flags(stored)).some(Boolean);
  return marked || Object.entries(seed).some(([key, usual]) => key in stored && flat(stored[key]) !== flat(usual));
}
/** Is this button, or this card, still the one everybody starts with? */
export const isUntouched = (work: Work, part: Part): boolean => (part === "button" ? !differs(work.button, buttonSeed) : !differs(work.card, cardSeed));

/** The text the classic design has stored for one of the two, or null when nobody has done anything with it there. */
export function classicWork(part: Part, text: string | null): string | null {
  try {
    const stored: unknown = JSON.parse(text ?? "null");
    if (!isObject(stored)) return null;
    return (typeof stored.phoneInput === "string" && stored.phoneInput.trim()) || differs(stored, classicSeed[part]) ? text : null;
  } catch {
    return null;
  }
}

/**
 * Button or card of the classic design, taken into the work of this one. There, each of them has a number of its own.
 * Here it becomes the number of the link when there is none yet, so that it is typed only once from now on.
 * `usual` is the country that the classic design assumes when nobody has chosen one.
 */
export function withClassic(now: Work, part: Part, text: string, usual: CountryCode): Partial<Work> {
  const stored: unknown = JSON.parse(text);
  if (!isObject(stored)) return {};
  const phone = typeof stored.phoneInput === "string" ? stored.phoneInput.trim() : "";
  const country = isCountryCode(stored.country) ? stored.country : usual;
  const free = phone !== "" && !now.phone.trim();
  const own = phone === "" || free || (phone === now.phone.trim() && country === now.country) ? null : { country, phone };
  const number = free ? { phone, country } : {};
  if (part === "button") return { ...number, button: { ...readButton({ ...classicSeed.button, ...stored }), own } };
  return { ...number, card: { ...readCard({ ...classicSeed.card, ...stored }), own } };
}
