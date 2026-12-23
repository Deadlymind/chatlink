"use client";
import { useMemo, useState } from "react";
import { digitsOf, latinDigits } from "@/lib/digits";
import { type Row, type State, stateOf, worstFirst } from "@/lib/rows";
import { exampleOpen } from "./example";

/** Which rows of the list are on the page, and which one stands open. */
export type Filter = "all" | State;
export type Counts = Record<Filter, number>;
type Held = { at: number; order: readonly number[]; count: number };

export const countStates = (rows: readonly Row[]): Counts => {
  const counts: Counts = { all: rows.length, fault: 0, check: 0, fine: 0 };
  for (const row of rows) counts[stateOf(row)] += 1;
  return counts;
};

const plain = (text: string) => latinDigits(text).normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
/** Finds rows by name, by words and, from three digits on, by number. */
export function findRows(rows: readonly Row[], query: string): Row[] {
  const wanted = plain(query).trim();
  if (!wanted) return [...rows];
  const digits = /^[+\d\s()./-]+$/.test(wanted) ? digitsOf(wanted).replace(/^0+/, "") : "";
  return rows.filter(({ name, message, folder, phone, input }) => (digits.length >= 3 && (phone.digits.includes(digits) || digitsOf(input).includes(digits))) || plain(`${name}\n${message}\n${folder}\n${input}`).includes(wanted));
}

export function usePeople(rows: readonly Row[], example: boolean) {
  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState("");
  const [worst, setWorst] = useState(true);
  /** Undefined as long as nobody has opened or closed a row: then the example shows how it is repaired. */
  const [held, setHeld] = useState<Held | null | undefined>();
  const counts = useMemo(() => countStates(rows), [rows]);
  const sorted = useMemo(() => {
    const some = findRows(filter === "all" ? rows : rows.filter((row) => stateOf(row) === filter), query);
    return worst ? worstFirst(some) : some;
  }, [rows, filter, query, worst]);

  // While a row is open, the list keeps its order: a repaired row must not run away from under one's hands.
  const usual = held === undefined && example ? { at: exampleOpen, order: sorted.map(({ at }) => at), count: rows.length } : held;
  const now = usual && usual.count === rows.length ? usual : null;
  const list = useMemo(() => (now ? now.order.map((at) => rows[at]) : sorted), [now, rows, sorted]);
  const order = () => list.map(({ at }) => at);

  return {
    list,
    counts,
    filter,
    query,
    worst,
    /** The row that stands open. */
    open: now ? (rows[now.at] ?? null) : null,
    toggle: (at: number) => setHeld(now?.at === at ? null : { at, order: order(), count: rows.length }),
    /** Keeps the list as it is while something in this row changes. */
    hold: (at: number) => setHeld({ at, order: order(), count: rows.length }),
    /** Opens a row that is only just being added, at the top of the list. */
    welcome: (at: number) => setHeld({ at, order: [at, ...order()], count: rows.length + 1 }),
    /** For a new list with a single row, which stands open at once. */
    begin: () => setHeld({ at: 0, order: [0], count: 1 }),
    close: () => setHeld(null),
    pick: (next: Filter) => {
      setFilter(next);
      setHeld(null);
    },
    search: (text: string) => {
      setQuery(text);
      setHeld(null);
    },
    sort: (first: boolean) => {
      setWorst(first);
      setHeld(null);
    },
    /** For another list: everything as in the beginning. */
    fresh: () => {
      setFilter("all");
      setQuery("");
      setHeld(undefined);
    },
  };
}
export type People = ReturnType<typeof usePeople>;
