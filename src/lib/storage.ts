"use client";
import { useSyncExternalStore } from "react";
import { edited } from "@/kit";

/**
 * A value in localStorage that several parts of the page share, and several tabs. The server and the
 * first picture in the browser see the fallback; what is stored appears right after.
 */
export function createLocalStore<T>(key: string, fallback: T, read: (stored: unknown) => T) {
  const listeners = new Set<() => void>();
  let knownText: string | null | undefined;
  let known: T = fallback;
  /** After a refused write (full, or a private window) the value lives in memory until one succeeds. */
  let refused = false;

  function get(): T {
    if (refused) return known;
    let text: string | null = null;
    try {
      text = window.localStorage.getItem(key);
    } catch {
      // Nothing can be stored here, so nothing is.
    }
    if (text === knownText) return known;
    knownText = text;
    try {
      known = text === null ? fallback : read(JSON.parse(text));
    } catch {
      known = fallback;
    }
    return known;
  }

  /** False when this device did not keep it. */
  function set(next: T | ((now: T) => T)): boolean {
    const value = typeof next === "function" ? (next as (now: T) => T)(get()) : next;
    try {
      const text = JSON.stringify(value);
      // As it was in the beginning: then nothing needs to be kept.
      if (text === JSON.stringify(fallback)) window.localStorage.removeItem(key);
      else window.localStorage.setItem(key, text);
      refused = false;
    } catch {
      refused = true;
      knownText = undefined;
      known = value;
    }
    for (const listener of listeners) listener();
    edited();
    return !refused;
  }

  function listen(listener: () => void) {
    listeners.add(listener);
    const other = (event: StorageEvent) => {
      if (event.key === key || event.key === null) listener();
    };
    window.addEventListener("storage", other);
    return () => {
      listeners.delete(listener);
      window.removeEventListener("storage", other);
    };
  }

  /** `kept` is false while this device refuses to store it. */
  return { get, set, kept: () => !refused, use: (): T => useSyncExternalStore(listen, get, () => fallback) };
}

const never = () => () => undefined;
/** False on the server and in the first picture: there nobody knows yet what is stored. */
export const useStored = (): boolean =>
  useSyncExternalStore(
    never,
    () => true,
    () => false,
  );

/** What the classic design has stored under a key, or null. */
export function readOld(key: string): unknown {
  try {
    return JSON.parse(window.localStorage.getItem(key) ?? "null");
  } catch {
    return null;
  }
}

export const newId = (): string => (typeof crypto.randomUUID === "function" ? crypto.randomUUID() : Math.random().toString(36).slice(2) + Date.now().toString(36));
