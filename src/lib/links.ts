"use client";
import { t } from "@/i18n";
import type { Table } from "./csv";
import { type CountryCode, isCountryCode } from "./countries";
import type { PhoneResult } from "./phone";
import { guessColumns } from "./rows";
import { createLocalStore, newId } from "./storage";
import { buildWaLink } from "./whatsapp";

/** The links somebody keeps. They are stored under the same name and in the same shape as in the first version. */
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
  /** Missing in the first version, and in every link outside a folder. */
  folder?: string;
};
export type NewLink = Omit<SavedLink, "id" | "createdAt" | "updatedAt">;
export const mostLinks = 500;

const text = (value: unknown): string => (typeof value === "string" ? value : "");
const time = (value: unknown): number => (typeof value === "number" && Number.isFinite(value) ? value : 0);

/** Reads what is stored, from any version. An entry without a number is no link; everything else can be missing. */
export function readLinks(stored: unknown): SavedLink[] {
  if (!Array.isArray(stored)) return [];
  const seen = new Set<string>();
  return stored.flatMap((entry: unknown): SavedLink[] => {
    if (typeof entry !== "object" || entry === null) return [];
    const one = entry as Partial<Record<keyof SavedLink, unknown>>;
    const digits = text(one.digits).replace(/\D/g, "");
    if (!digits || !isCountryCode(one.country)) return [];
    const id = text(one.id);
    const unique = id && !seen.has(id) ? id : newId();
    seen.add(unique);
    const message = text(one.message);
    const folder = text(one.folder).trim();
    return [{ id: unique, label: text(one.label), country: one.country, phoneInput: text(one.phoneInput) || `+${digits}`, digits, message, url: buildWaLink(digits, message), createdAt: time(one.createdAt), updatedAt: time(one.updatedAt) || time(one.createdAt), ...(folder ? { folder } : {}) }];
  });
}

const store = createLocalStore<SavedLink[]>("chatlink:links:v1", [], readLinks);
export const useSavedLinks = store.use;
export const savedLinks = store.get;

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

/** Adds as many as there is room for, and gives back those. */
export function addLinks(items: readonly NewLink[]): SavedLink[] {
  const now = Date.now();
  const links = store.get();
  const made = items.slice(0, Math.max(0, mostLinks - links.length)).map((item, at) => ({ ...item, id: newId(), createdAt: now + at, updatedAt: now + at }));
  if (made.length) store.set([...made, ...links]);
  return made;
}

export function duplicateLink(id: string): SavedLink | null {
  const links = store.get();
  const at = links.findIndex((one) => one.id === id);
  if (at < 0 || links.length >= mostLinks) return null;
  const now = Date.now();
  const made = { ...links[at], id: newId(), label: t("{label} (copy)", { label: links[at].label || t("Link") }), createdAt: now, updatedAt: now };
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

export const foldersOf = (links: readonly SavedLink[]): string[] => [...new Set(links.flatMap(({ folder }) => (folder ? [folder] : [])))].sort((a, b) => a.localeCompare(b));

export type Order = "newest" | "changed" | "name";
/** Searches names, numbers, words and folders. A query of digits only looks at numbers from three digits on, so that "2" does not find everything. */
export function pickLinks(links: readonly SavedLink[], query: string, folder: string | null, order: Order): SavedLink[] {
  const plain = (value: string) => value.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
  const wanted = plain(query.trim());
  const digits = /^[+\d\s()./-]+$/.test(wanted) ? wanted.replace(/\D/g, "").replace(/^0+/, "") : "";
  const words = wanted.split(/\s+/).filter(Boolean);
  const found = links.filter((link) => {
    if (folder !== null && (link.folder ?? "") !== folder) return false;
    if (!wanted) return true;
    if (digits && link.digits.includes(digits)) return true;
    const all = plain(`${link.label} ${link.message} ${link.folder ?? ""}`);
    return words.every((word) => all.includes(word));
  });
  if (order === "name") return found.sort((a, b) => (a.label || a.digits).localeCompare(b.label || b.digits, undefined, { numeric: true }));
  return order === "changed" ? found.sort((a, b) => b.updatedAt - a.updatedAt) : found;
}

export const linksHead = ["name", "folder", "country", "e164", "message", "whatsapp_link", "created", "updated"] as const;
export const linksRows = (links: readonly SavedLink[]): string[][] =>
  links.map(({ label, folder, country, digits, message, url, createdAt, updatedAt }) => [label, folder ?? "", country, `+${digits}`, message, url, new Date(createdAt).toISOString(), new Date(updatedAt).toISOString()]);

/** Links from a table, also one that this app or its first version wrote. Rows without a usable number are counted. */
export function linksFrom(table: Table, usual: CountryCode, analyze: (raw: string, country: CountryCode) => PhoneResult): { links: NewLink[]; skipped: number } {
  const map = guessColumns(table);
  const urlAt = table.head.findIndex((name) => /^(?:whatsapp_link|link|url)$/i.test(name));
  let skipped = 0;
  const links = table.rows.flatMap((row): NewLink[] => {
    const cell = (at: number | undefined) => (at === undefined || at < 0 ? "" : (row[at] ?? "").trim());
    const url = cell(urlAt);
    const inUrl = /wa\.me\/(\d{6,})(?:\?text=([^&#]*))?/.exec(url);
    const input = cell(map.phone) || (inUrl ? `+${inUrl[1]}` : "");
    const code = cell(map.country).toUpperCase();
    const phone = analyze(input, isCountryCode(code) ? code : usual);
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
    return [{ label: cell(map.name), country: phone.country ?? usual, phoneInput: phone.international || input, digits: phone.digits, message: words, url: buildWaLink(phone.digits, words), ...(folder ? { folder } : {}) }];
  });
  return { links, skipped };
}

/** The country chosen last, for the next number. */
const country = createLocalStore<string | null>("chatlink:country", null, (stored) => (isCountryCode(stored) ? stored : null));
export const rememberCountry = (code: CountryCode): void => {
  if (country.get() !== code) country.set(code);
};
export const useLastCountry = country.use;
/** Forgets it, and gives it back for Undo. */
export function forgetCountry(): CountryCode | null {
  const last = country.get();
  if (last) country.set(null);
  return last;
}
