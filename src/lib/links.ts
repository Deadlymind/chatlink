"use client";
import { locale, t } from "@/i18n";
import { fromClassic } from "@/kit";
import type { Table } from "./csv";
import { type CountryCode, isCountryCode } from "./countries";
import { digitsOf, latinDigits } from "./digits";
import type { PhoneResult } from "./phone";
import { guessColumns, numberIn } from "./rows";
import { createLocalStore, newId, readOld } from "./storage";
import { buildWaLink } from "./whatsapp";

/**
 * The links somebody keeps. The classic design of this app has a list of its own under another name. This one
 * takes over what is news there and never writes to it.
 */
export type SavedLink = {
  id: string;
  label: string;
  country: CountryCode;
  /** As it was typed, so that editing shows the owner's own way of writing it. */
  phoneInput: string;
  digits: string;
  message: string;
  url: string;
  createdAt: number;
  updatedAt: number;
  /** Missing in every link outside a folder. */
  folder?: string;
  /** The entry of the classic design it came from, and when that was changed last. */
  classic?: { id: string; at: number };
};
export type NewLink = Omit<SavedLink, "id" | "createdAt" | "updatedAt" | "classic">;
export const mostLinks = 500;

const text = (value: unknown): string => (typeof value === "string" ? value : "");
const time = (value: unknown): number => (typeof value === "number" && Number.isFinite(value) ? value : 0);

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null;

/** Reads what is stored, by this design or the classic one. An entry without a number is no link; everything else can be missing. */
export function readLinks(stored: unknown): SavedLink[] {
  if (!Array.isArray(stored)) return [];
  const seen = new Set<string>();
  return stored.flatMap((one: unknown, at): SavedLink[] => {
    if (!isObject(one)) return [];
    const digits = text(one.digits).replace(/\D/g, "");
    if (!digits || !isCountryCode(one.country)) return [];
    // The same entry has to get the same name every time, or it would look like news.
    let unique = text(one.id) || `link-${at}`;
    while (seen.has(unique)) unique += `-${at}`;
    seen.add(unique);
    const message = text(one.message);
    const folder = text(one.folder).trim();
    return [{ id: unique, label: text(one.label), country: one.country, phoneInput: text(one.phoneInput) || `+${digits}`, digits, message, url: buildWaLink(digits, message), createdAt: time(one.createdAt), updatedAt: time(one.updatedAt) || time(one.createdAt), ...(folder ? { folder } : {}), ...(isObject(one.classic) ? { classic: { id: text(one.classic.id), at: time(one.classic.at) } } : {}) }];
  });
}

const store = createLocalStore<SavedLink[]>("chatlink:new:links", [], readLinks);
export const useSavedLinks = store.use;
export const savedLinks = store.get;
/** False while this browser refuses to store the list: then it only lives as long as the page. */
export const linksKept = store.kept;

/** Where the classic design keeps its links and the country chosen last. This one only reads there. */
export const classicPlaces = ["chatlink:links:v1", "chatlink:country"] as const;

/**
 * Brings links over from the classic design. One that nobody has changed here gives way to its newer version.
 * If it was changed on both sides, both stay. `left` counts those that found no room.
 */
export function withNews(links: readonly SavedLink[], news: readonly SavedLink[]): { links: SavedLink[]; left: number } {
  const next = [...links];
  const added: SavedLink[] = [];
  let left = 0;
  for (const one of news) {
    const arrived: SavedLink = { ...one, classic: { id: one.id, at: one.updatedAt } };
    const untouched = next.findIndex(({ classic, updatedAt }) => classic?.id === one.id && classic.at === updatedAt);
    if (untouched >= 0) {
      const { id, folder } = next[untouched];
      next[untouched] = { ...arrived, id, ...(folder ? { folder } : {}) };
    } else if (next.length + added.length >= mostLinks) left += 1;
    else added.push(next.some(({ id }) => id === one.id) ? { ...arrived, id: newId() } : arrived);
  }
  return { links: [...added, ...next], left };
}
/** Looks for links that were saved or changed in the classic design since the last time. */
export function takeClassicLinks(): void {
  const { news, taken } = fromClassic("links", readLinks(readOld(classicPlaces[0])));
  if (!news.length) return;
  const { links, left } = withNews(store.get(), news);
  // Without room for all of them they stay news, and come when there is some.
  if (store.set(links) && !left) taken();
}

/** Saves a new link or a changed one. Null when all places are taken: links already there are never dropped. */
export function saveLink(link: NewLink, id?: string | null): SavedLink | null {
  const now = Date.now();
  const links = store.get();
  const before = id ? links.find((one) => one.id === id) : undefined;
  if (before) {
    const changed: SavedLink = { ...before, ...link, updatedAt: now };
    if (!link.folder) delete changed.folder;
    store.set(links.map((one) => (one.id === id ? changed : one)));
    return changed;
  }
  if (links.length >= mostLinks) return null;
  const made: SavedLink = { ...link, id: newId(), createdAt: now, updatedAt: now };
  if (!link.folder) delete made.folder;
  store.set([made, ...links]);
  return made;
}

/** Puts the former state of a changed link back, for Undo. */
export const restoreLink = (before: SavedLink): boolean => store.set((links) => links.map((one) => (one.id === before.id ? before : one)));

/** Adds as many as there is room for, and gives back those. */
export function addLinks(items: readonly NewLink[]): SavedLink[] {
  const now = Date.now();
  const links = store.get();
  const made = items.slice(0, Math.max(0, mostLinks - links.length)).map((item, at) => ({ ...item, id: newId(), createdAt: now + at, updatedAt: now + at }));
  if (made.length) store.set([...made, ...links]);
  return made;
}

/** Those that are not in the list yet: whoever opens the same file twice must not get everything twice. */
export function onlyNew(items: readonly NewLink[], links: readonly SavedLink[]): NewLink[] {
  const seen = new Set<string>();
  const same = ({ label, digits, message }: NewLink) => JSON.stringify([label.trim(), digits, message]);
  for (const link of links) seen.add(same(link));
  return items.filter((item) => {
    const key = same(item);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

export function duplicateLink(id: string): SavedLink | null {
  const links = store.get();
  const at = links.findIndex((one) => one.id === id);
  if (at < 0 || links.length >= mostLinks) return null;
  const now = Date.now();
  const made: SavedLink = { ...links[at], id: newId(), label: t("{label} (copy)", { label: links[at].label || t("Link") }), createdAt: now, updatedAt: now };
  delete made.classic;
  store.set([...links.slice(0, at), made, ...links.slice(at)]);
  return made;
}

/** Takes links out and gives them back with their places, for Undo. */
export type Removed = readonly { link: SavedLink; at: number }[];
export function removeLinks(ids: ReadonlySet<string>): Removed {
  const links = store.get();
  const removed = links.flatMap((link, at) => (ids.has(link.id) ? [{ link, at }] : []));
  if (removed.length) store.set(links.filter(({ id }) => !ids.has(id)));
  return removed;
}
/** Puts them back where they were. What has been added or changed since stays. */
export function putBack(removed: Removed): void {
  store.set((links) => {
    const next = [...links];
    for (const { link, at } of removed) if (!next.some(({ id }) => id === link.id)) next.splice(Math.min(at, next.length), 0, link);
    return next;
  });
}

function inFolder(link: SavedLink, folder: string): SavedLink {
  const moved: SavedLink = { ...link, folder };
  if (!folder) delete moved.folder;
  return moved;
}
/** Moves links into a folder, or out of all with "". Gives back which folder each was in, for Undo. */
export function moveLinks(ids: ReadonlySet<string>, folder: string): Map<string, string> {
  const before = new Map<string, string>();
  const name = folder.trim();
  store.set((links) =>
    links.map((link) => {
      if (!ids.has(link.id) || (link.folder ?? "") === name) return link;
      before.set(link.id, link.folder ?? "");
      return inFolder(link, name);
    }),
  );
  return before;
}
export function moveBack(before: ReadonlyMap<string, string>): void {
  store.set((links) =>
    links.map((link) => {
      const folder = before.get(link.id);
      if (folder === undefined) return link;
      return inFolder(link, folder);
    }),
  );
}

export const foldersOf = (links: readonly SavedLink[]): string[] => [...new Set(links.flatMap(({ folder }) => (folder ? [folder] : [])))].sort((a, b) => a.localeCompare(b, locale()));

export type Order = "newest" | "changed" | "name";
/** Searches names, numbers, words and folders. A query of digits only looks at numbers from three digits on, so that "2" does not find everything. */
export function pickLinks(links: readonly SavedLink[], query: string, folder: string | null, order: Order): SavedLink[] {
  const plain = (value: string) => value.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
  const wanted = plain(latinDigits(query).trim());
  const digits = /^[+\d\s()./-]+$/.test(wanted) ? digitsOf(wanted).replace(/^0+/, "") : "";
  const words = wanted.split(/\s+/).filter(Boolean);
  const found = links.filter((link) => {
    if (folder !== null && (link.folder ?? "") !== folder) return false;
    if (!wanted) return true;
    if (digits.length >= 3 && link.digits.includes(digits)) return true;
    const all = plain(latinDigits(`${link.label} ${link.message} ${link.folder ?? ""}`));
    return words.every((word) => all.includes(word));
  });
  if (order === "name") return found.sort((a, b) => (a.label || a.digits).localeCompare(b.label || b.digits, locale(), { numeric: true }));
  return order === "changed" ? found.sort((a, b) => b.updatedAt - a.updatedAt) : found;
}

export const linksHead = ["name", "folder", "country", "e164", "message", "whatsapp_link", "created", "updated"] as const;
export const linksRows = (links: readonly SavedLink[]): string[][] =>
  links.map(({ label, folder, country, digits, message, url, createdAt, updatedAt }) => [label, folder ?? "", country, `+${digits}`, message, url, new Date(createdAt).toISOString(), new Date(updatedAt).toISOString()]);

/** Links from a table, also one that this app wrote in either design. Rows without a usable number are counted. */
export function linksFrom(table: Table, usual: CountryCode, analyze: (raw: string, country: CountryCode) => PhoneResult, language?: string): { links: NewLink[]; skipped: number } {
  const map = guessColumns(table);
  const urlAt = table.head.findIndex((name) => /^(?:whatsapp_link|link|url)$/i.test(name));
  let skipped = 0;
  const links = table.rows.flatMap((row): NewLink[] => {
    const cell = (at: number | undefined) => (at === undefined || at < 0 ? "" : (row[at] ?? "").trim());
    const url = cell(urlAt);
    const inUrl = /wa\.me\/(\d{6,})(?:\?text=([^&#]*))?/.exec(url);
    const { raw, country } = numberIn(row, map, usual, language);
    const input = raw || (inUrl ? `+${inUrl[1]}` : "");
    const phone = analyze(input, country);
    if (phone.status !== "valid" && phone.status !== "possible") {
      skipped += 1;
      return [];
    }
    let words = cell(map.message);
    if (!words && inUrl?.[2]) {
      try {
        words = decodeURIComponent(inUrl[2]);
      } catch {
        // The link is damaged; its number still counts.
      }
    }
    const folder = cell(map.folder);
    return [{ label: cell(map.name), country: phone.country ?? country, phoneInput: phone.international || input, digits: phone.digits, message: words, url: buildWaLink(phone.digits, words), ...(folder ? { folder } : {}) }];
  });
  return { links, skipped };
}

/** The country chosen last, for the next number. */
const asCountry = (stored: unknown): CountryCode | null => (isCountryCode(stored) ? stored : null);
const country = createLocalStore<CountryCode | null>("chatlink:new:country", null, asCountry);
const classicCountry = createLocalStore<CountryCode | null>(classicPlaces[1], null, asCountry);
export const rememberCountry = (code: CountryCode): void => {
  if (country.get() !== code) country.set(code);
};
/** Chosen here, or else in the classic design. */
export function useLastCountry(): CountryCode | null {
  const here = country.use();
  const there = classicCountry.use();
  return here ?? there;
}
/** Forgets it, and gives it back for Undo. */
export function forgetCountry(): CountryCode | null {
  const last = country.get();
  if (last) country.set(null);
  return last;
}
