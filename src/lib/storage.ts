"use client";

import { useSyncExternalStore } from "react";

/**
 * Tiny localStorage-backed store usable with useSyncExternalStore.
 * Server snapshot is always the fallback, so server HTML and the first client
 * render match; the stored value appears right after hydration.
 */
export function createLocalStore<T>(key: string, fallback: T, validate?: (v: unknown) => T) {
  const listeners = new Set<() => void>();
  let cachedRaw: string | null | undefined;
  let cachedValue: T = fallback;
  /** True after a failed write: the value then lives in memory only, until a write succeeds. */
  let memoryOnly = false;

  function read(): T {
    if (memoryOnly) return cachedValue;
    let raw: string | null = null;
    try {
      raw = window.localStorage.getItem(key);
    } catch {
      raw = null;
    }
    if (raw === cachedRaw) return cachedValue;
    cachedRaw = raw;
    if (raw == null) {
      cachedValue = fallback;
    } else {
      try {
        const parsed: unknown = JSON.parse(raw);
        cachedValue = validate ? validate(parsed) : (parsed as T);
      } catch {
        cachedValue = fallback;
      }
    }
    return cachedValue;
  }

  function write(next: T | ((prev: T) => T)) {
    const value = typeof next === "function" ? (next as (prev: T) => T)(read()) : next;
    try {
      window.localStorage.setItem(key, JSON.stringify(value));
      memoryOnly = false;
    } catch {
      // Storage full or unavailable (private mode). Keep in memory for this session.
      memoryOnly = true;
      cachedRaw = undefined;
      cachedValue = value;
    }
    listeners.forEach((l) => l());
  }

  function subscribe(listener: () => void) {
    listeners.add(listener);
    const onStorage = (e: StorageEvent) => {
      if (e.key === key) listener();
    };
    window.addEventListener("storage", onStorage);
    return () => {
      listeners.delete(listener);
      window.removeEventListener("storage", onStorage);
    };
  }

  function useValue(): T {
    return useSyncExternalStore(subscribe, read, () => fallback);
  }

  return { read, write, subscribe, useValue };
}

/** True only after hydration on the client. */
const noopSubscribe = () => () => {};
export function useHydrated() {
  return useSyncExternalStore(
    noopSubscribe,
    () => true,
    () => false,
  );
}

export function newId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  return Math.random().toString(36).slice(2) + Date.now().toString(36);
}
