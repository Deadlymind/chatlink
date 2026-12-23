import { type CountryCode, countryFrom } from "./countries";
import type { Table } from "./csv";
import { bringsCode } from "./digits";
import type { PhoneResult } from "./phone";
import { buildWaLink } from "./whatsapp";

/** From a table of contacts to one link for every row, and what is the matter with the rest. */
export type Field = "phone" | "country" | "message" | "name" | "folder";
export const fields: readonly Field[] = ["phone", "name", "country", "message", "folder"];
export type Mapping = Partial<Record<Field, number>>;
const isField = (name: string): name is Field => (fields as readonly string[]).includes(name);

/** Headings that say what a column holds, also those of the files this app writes itself. */
const aliases: Record<Field, readonly string[]> = {
  phone: ["phone", "number", "phone number", "phone_number", "mobile", "whatsapp", "whatsapp number", "tel", "telephone", "cell", "cell phone", "e164", "telefon", "telefono", "teléfono", "telefone", "celular", "handy", "móvil", "movil", "numero", "número", "téléphone"],
  country: ["country", "country code", "country_code", "iso", "region", "land", "país", "pais", "pays"],
  message: ["message", "text", "msg", "prefilled message", "body", "words", "nachricht", "mensaje", "mensagem"],
  name: ["name", "label", "contact", "customer", "title", "business", "full name", "first name", "nombre", "nome", "nom"],
  folder: ["folder", "group", "ordner", "carpeta", "pasta", "dossier"],
};

export function guessColumns({ head, rows }: Table): Mapping {
  const map: Mapping = {};
  const lower = head.map((name) => name.toLowerCase().replace(/\s+/g, " ").trim());
  for (const field of fields) {
    // The names of the list in their order: "phone" counts before "e164" when both are there.
    const found = aliases[field].map((name) => lower.indexOf(name)).find((at) => at >= 0);
    if (found !== undefined) map[field] = found;
  }
  if (map.phone === undefined) {
    // No heading helps: the column in which most cells look like phone numbers.
    const some = rows.slice(0, 50);
    const shares = head.map((_, at) => some.filter((row) => /^[^\p{L}]*\+?\p{Nd}[\p{Nd}\s().\-/]{6,}$/u.test(row[at] ?? "")).length / Math.max(1, some.length));
    const best = Math.max(0, ...shares);
    if (best >= 0.5) map.phone = shares.indexOf(best);
  }
  return map;
}

/** {Order number} and {order_number} mean the same column. */
export const keyOf = (name: string): string => name.trim().toLowerCase().replace(/\s+/g, "_");

export type Trouble = { text: string; values?: Record<string, string | number> };
export type Row = {
  /** Its place in the file, from 0. */
  at: number;
  name: string;
  folder: string;
  /** As it stands in the list. */
  input: string;
  /** The country its number was read for: its own, or the usual one. */
  country: CountryCode;
  phone: PhoneResult;
  message: string;
  url: string;
  /** The link works, but somebody should look at it. */
  doubts: Trouble[];
  /** Without this there is no link. */
  fault: Trouble | null;
};

export const mostRows = 5000;

const cellIn = (row: readonly string[], mapping: Mapping, field: Field): string => (mapping[field] === undefined ? "" : (row[mapping[field]] ?? "").trim());

/** What there is to read of a number in a row: some lists hold whole links instead. `strange` is a country nobody knows. */
export function numberIn(row: readonly string[], mapping: Mapping, usual: CountryCode, language = "en"): { raw: string; country: CountryCode; strange: string } {
  const input = cellIn(row, mapping, "phone");
  const named = cellIn(row, mapping, "country");
  const found = named ? countryFrom(named, language) : null;
  const linked = /(?:wa\.me\/|[?&]phone=)(?:\+|%2B)?(\d{6,15})/i.exec(input);
  return { raw: linked ? `+${linked[1]}` : input, country: found ?? usual, strange: named && !found ? named : "" };
}

type Options = { mapping: Mapping; country: CountryCode; message: string; analyze: (raw: string, country: CountryCode) => PhoneResult; /** The names of countries are also read in this language. */ language?: string };

export function makeRows({ head, rows }: Table, { mapping, country: usual, message: common, analyze, language }: Options): Row[] {
  const { phone: phoneAt } = mapping;
  if (phoneAt === undefined) return [];
  const keys = head.map(keyOf);
  const cell = (row: readonly string[], field: Field) => cellIn(row, mapping, field);
  const seen = new Map<string, number>();
  return rows.slice(0, mostRows).map((row, at) => {
    const doubts: Trouble[] = [];
    const { raw, country, strange } = numberIn(row, mapping, usual, language);
    const phone = analyze(raw, country);
    // A number with its own country code does not need the column.
    if (strange && !bringsCode(raw)) doubts.push({ text: "“{country}” is no country this app knows. The usual one was taken.", values: { country: strange.slice(0, 30) } });
    const own = cell(row, "message");
    const gaps = new Set<string>();
    const message = (own || common).replace(/\{([^{}\n]+)\}/g, (whole, name: string) => {
      const key = keyOf(name);
      const column = keys.indexOf(key);
      // {name} also finds the names when their column is called "Customer".
      const value = column < 0 ? (isField(key) ? cell(row, key) : "") : (row[column] ?? "").trim();
      if (!value) gaps.add(whole);
      return value || whole;
    });
    for (const gap of gaps) doubts.push({ text: "There is still a gap to fill: {gap}", values: { gap } });
    const usable = phone.status === "valid" || phone.status === "possible";
    if (phone.status === "possible") doubts.push({ text: phone.message });
    if (usable) {
      const first = seen.get(phone.digits);
      if (first === undefined) seen.set(phone.digits, at);
      else doubts.push({ text: "The same number as in row {row}.", values: { row: first + 1 } });
    }
    return {
      at,
      name: cell(row, "name"),
      folder: cell(row, "folder"),
      input: cell(row, "phone"),
      country,
      phone,
      message,
      url: usable ? buildWaLink(phone.digits, message) : "",
      doubts,
      fault: usable ? null : phone.status === "empty" ? { text: "Missing number" } : { text: phone.message },
    };
  });
}

export type State = "fine" | "check" | "fault";
export const stateOf = (row: Row): State => (row.fault ? "fault" : row.doubts.length ? "check" : "fine");

/** Faults first, then doubts, then the rest, each in the order of the file. */
export const worstFirst = (rows: readonly Row[]): Row[] => {
  const rank = { fault: 0, check: 1, fine: 2 } as const;
  return [...rows].sort((a, b) => rank[stateOf(a)] - rank[stateOf(b)] || a.at - b.at);
};
