"use client";

import { t } from "@/i18n";


import type { CountryCode } from "libphonenumber-js";
import { createLocalStore, newId } from "./storage";
import { isCountryCode } from "./countries";

export type SavedLink = {
  id: string;
  label: string;
  country: CountryCode;
  /** What the user typed (kept so editing shows their own formatting). */
  phoneInput: string;
  /** Digits with country code — used to build the link. */
  digits: string;
  message: string;
  url: string;
  createdAt: number;
  updatedAt: number;
};

export const MAX_SAVED_LINKS = 500;

function validateLinks(value: unknown): SavedLink[] {
  if (!Array.isArray(value)) return [];
  return value.filter(
    (v): v is SavedLink =>
      !!v &&
      typeof v === "object" &&
      typeof (v as SavedLink).id === "string" &&
      typeof (v as SavedLink).digits === "string" &&
      typeof (v as SavedLink).url === "string" &&
      isCountryCode((v as SavedLink).country),
  );
}

export const linksStore = createLocalStore<SavedLink[]>("chatlink:links:v1", [], validateLinks);

export const useSavedLinks = linksStore.useValue;

/** Returns null when the link is new and My links is full. Links already saved are never dropped. */
export function saveLink(input: Omit<SavedLink, "id" | "createdAt" | "updatedAt">, id?: string): SavedLink | null {
  const now = Date.now();
  let saved = null as SavedLink | null;
  linksStore.write((prev) => {
    const existing = id ? prev.find((l) => l.id === id) : undefined;
    if (existing) {
      const updated: SavedLink = { ...existing, ...input, updatedAt: now };
      saved = updated;
      return prev.map((l) => (l.id === id ? updated : l));
    }
    if (prev.length >= MAX_SAVED_LINKS) return prev;
    const fresh: SavedLink = { ...input, id: newId(), createdAt: now, updatedAt: now };
    saved = fresh;
    return [fresh, ...prev];
  });
  return saved;
}

/** Adds as many of the links as there is room for and returns how many were added. Links already saved are never dropped. */
export function addLinks(items: Omit<SavedLink, "id" | "createdAt" | "updatedAt">[]): number {
  const now = Date.now();
  let added = 0;
  linksStore.write((prev) => {
    const fresh = items
      .slice(0, Math.max(0, MAX_SAVED_LINKS - prev.length))
      .map((item, i) => ({ ...item, id: newId(), createdAt: now + i, updatedAt: now + i }));
    added = fresh.length;
    return [...fresh, ...prev];
  });
  return added;
}

export function duplicateLink(id: string): SavedLink | undefined {
  let copy: SavedLink | undefined;
  linksStore.write((prev) => {
    const idx = prev.findIndex((l) => l.id === id);
    if (idx === -1 || prev.length >= MAX_SAVED_LINKS) return prev;
    const now = Date.now();
    copy = { ...prev[idx], id: newId(), label: t("{label} (copy)", { label: prev[idx].label || t("Link") }), createdAt: now, updatedAt: now };
    const next = [...prev];
    next.splice(idx, 0, copy);
    return next;
  });
  return copy;
}

export function deleteLink(id: string) {
  linksStore.write((prev) => prev.filter((l) => l.id !== id));
}

/** Puts back the given links that are missing now. Links added or edited since are kept. */
export function restoreLinks(links: SavedLink[], index = Infinity) {
  linksStore.write((prev) => {
    const missing = links.filter((l) => !prev.some((p) => p.id === l.id));
    if (missing.length === 0) return prev;
    const next = [...prev];
    next.splice(Math.min(index, next.length), 0, ...missing);
    return next;
  });
}

export function clearLinks() {
  linksStore.write([]);
}

export function getLink(id: string): SavedLink | undefined {
  return linksStore.read().find((l) => l.id === id);
}
