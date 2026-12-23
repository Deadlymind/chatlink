"use client";
import { useCallback, useDeferredValue, useEffect, useMemo, useState } from "react";
import { useDraft, useHistory } from "@/kit";
import { type CountryCode, isCountryCode } from "@/lib/countries";
import { letterOf, type Table } from "@/lib/csv";
import type { PhoneResult } from "@/lib/phone";
import { type Field, fields, guessColumns, makeRows, type Mapping, mostRows, numberIn, type Row } from "@/lib/rows";
import { useHomeCountry, usePhones } from "@/link/phones";
import { useLocale } from "@/use-locale";
import { exampleTable, exampleWords } from "./example";

/** A list of people and what every one of them gets. */
export type Bulk = {
  /** The name of the file, or nothing for a list that was pasted or typed. */
  file: string;
  /** Which sheet of it, when there are several. */
  sheet: string;
  /** Null stands for the example. */
  table: Table | null;
  /** Null: the columns are found by their headings. */
  mapping: Mapping | null;
  country: CountryCode | null;
  /** For every row that has no words of its own. Null is the suggestion that goes with the example. */
  words: string | null;
  /** Rows of the file that were left out because there are too many. */
  left: number;
  /** The line of a quotation mark that is never closed, or 0. */
  quote: number;
};
export const emptyBulk: Bulk = { file: "", sheet: "", table: null, mapping: null, country: null, words: null, left: 0, quote: 0 };

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value);
const cellsOf = (value: unknown): string[] => (Array.isArray(value) ? value.map((cell) => (typeof cell === "string" ? cell : "")) : []);

/** A list as it comes out of the drawer. */
export function readBulk(stored: unknown): Bulk {
  if (!isObject(stored)) return emptyBulk;
  const { table, mapping, country, words, file, sheet, left, quote } = stored;
  const head = isObject(table) ? cellsOf(table.head) : [];
  const rows = isObject(table) && Array.isArray(table.rows) ? table.rows.map(cellsOf) : [];
  return {
    file: typeof file === "string" ? file : "",
    sheet: typeof sheet === "string" ? sheet : "",
    table: head.length ? { head, rows } : null,
    mapping: isObject(mapping) ? Object.fromEntries(fields.flatMap((field) => (Number.isInteger(mapping[field]) ? [[field, mapping[field]]] : []))) : null,
    country: isCountryCode(country) ? country : null,
    words: typeof words === "string" ? words : null,
    left: typeof left === "number" ? left : 0,
    quote: typeof quote === "number" ? quote : 0,
  };
}

/** Puts a value into a row. A field that has no column yet gets one. */
export function withCell({ head, rows }: Table, mapping: Mapping, at: number, field: Field, value: string): { table: Table; mapping: Mapping } {
  const column = mapping[field] ?? head.length;
  const wide = column < head.length ? head : [...head, head.some((name) => name.toLowerCase() === field) ? letterOf(column) : field];
  const even = (row: readonly string[]) => Array.from({ length: wide.length }, (_, cell) => row[cell] ?? "");
  return {
    mapping: { ...mapping, [field]: column },
    table: { head: wide, rows: rows.map((row, index) => (index === at ? even(row).map((cell, place) => (place === column ? value : cell)) : row.length < wide.length ? even(row) : row)) },
  };
}

type Analyze = (raw: string, country: CountryCode) => PhoneResult;
/** Every number is read once: the same list is looked at again with every letter somebody types. */
const known = new Map<string, PhoneResult>();
const keyOf = (raw: string, country: CountryCode) => `${country} ${raw}`;
const remembered =
  (analyze: Analyze): Analyze =>
  (raw, country) => {
    const key = keyOf(raw, country);
    const before = known.get(key);
    if (before) return before;
    const result = analyze(raw, country);
    known.set(key, result);
    return result;
  };
/** So many are read in one go without anybody noticing. */
const atOnce = 250;

/** The rows with their links. A long list is read in slices, so that the page stays awake; until then there is only how far it is. */
function useRows(table: Table, options: { mapping: Mapping; country: CountryCode; message: string; language: string }): { rows: Row[] | null; read: number } {
  const { mapping, country, message, language } = options;
  const analyze = usePhones()?.analyzePhone;
  const [round, setRound] = useState(0);
  const open = useMemo(() => {
    // Asked again after every slice.
    void round;
    const some = mapping.phone === undefined ? [] : table.rows.slice(0, mostRows);
    return some.map((row) => numberIn(row, mapping, country, language)).filter(({ raw, country: of }) => raw && !known.has(keyOf(raw, of)));
  }, [table, mapping, country, language, round]);
  const waits = open.length > atOnce;
  useEffect(() => {
    if (!waits || !analyze) return;
    const timer = setTimeout(() => {
      if (known.size > 30_000) known.clear();
      const read = remembered(analyze);
      for (const { raw, country: of } of open.slice(0, atOnce)) read(raw, of);
      setRound((now) => now + 1);
    });
    return () => clearTimeout(timer);
  }, [waits, analyze, open]);
  const rows = useMemo(() => (analyze && !waits ? makeRows(table, { mapping, country, message, language, analyze: remembered(analyze) }) : null), [analyze, waits, table, mapping, country, message, language]);
  return { rows, read: Math.min(table.rows.length, mostRows) - open.length };
}

/** `first` are the rows of the example as the server has read them, for the time until the page can do that itself. */
export function useBulk(first: Row[]) {
  const language = useLocale();
  const home = useHomeCountry();
  const history = useHistory<Bulk>(emptyBulk, 60);
  const { value: bulk, set, reset } = history;
  /** From the first change on, everything is kept: also the way back to the example. */
  const [begun, setBegun] = useState(false);
  const draft = useDraft<Bulk>("bulk", begun ? bulk : null, (stored) => {
    reset(readBulk(stored));
    setBegun(true);
  });
  const example = bulk.table === null;
  const table = useMemo(() => {
    // The example speaks the language of the page.
    void language;
    return bulk.table ?? exampleTable();
  }, [bulk.table, language]);
  const words = bulk.words ?? (example ? exampleWords() : "");
  const guessed = useMemo(() => guessColumns(table), [table]);
  const mapping = bulk.mapping ?? guessed;
  const country = bulk.country ?? home;
  // Whoever types goes first: a long list may be a moment behind.
  const message = useDeferredValue(words);
  const { rows, read } = useRows(table, { mapping, country, message, language });

  const alter = useCallback(
    (patch: Partial<Bulk> | ((now: Bulk) => Partial<Bulk>), label?: string) => {
      setBegun(true);
      set((now) => {
        const next = { ...now, ...(typeof patch === "function" ? patch(now) : patch) };
        // The numbers of a list keep their country, whatever is chosen on another page later.
        return next.table && !next.country ? { ...next, country: home } : next;
      }, label);
    },
    [set, home],
  );
  return { bulk, alter, example, table, words, mapping, country, rows: rows ?? (example ? first : null), read, draft, history };
}
export type BulkTools = ReturnType<typeof useBulk>;
