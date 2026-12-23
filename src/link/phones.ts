"use client";
import { useMemo, useSyncExternalStore } from "react";
import { type CountryCode, fallbackCountry, isCountryCode } from "@/lib/countries";
import { useLastCountry } from "@/lib/links";
import type { PhoneResult } from "@/lib/phone";

/** The rules for the numbers of all countries weigh more than the page, so they come after it. */
type Rules = typeof import("@/lib/phone");
let rules: Rules | null = null;
let loading: Promise<Rules> | undefined;
const listeners = new Set<() => void>();

export function loadPhones(): Promise<Rules> {
  loading ??= import("@/lib/phone").then(
    (loaded) => {
      rules = loaded;
      for (const listener of listeners) listener();
      return loaded;
    },
    (error: unknown) => {
      // The next attempt may find a connection.
      loading = undefined;
      throw error;
    },
  );
  return loading;
}
const listen = (listener: () => void) => {
  listeners.add(listener);
  loadPhones().catch(() => undefined);
  return () => {
    listeners.delete(listener);
  };
};
const now = () => rules;
const none = () => null;
export const usePhones = (): Rules | null => useSyncExternalStore(listen, now, none);

/** Does a link with it open a chat? It does when the number fits the plan of its country, or at least could. */
export const usable = ({ status }: Pick<PhoneResult, "status">): boolean => status === "valid" || status === "possible";

/** Null while the rules are still on their way. */
export function usePhone(raw: string, country: CountryCode): PhoneResult | null {
  const known = usePhones();
  return useMemo(() => known && known.analyzePhone(raw, country), [known, raw, country]);
}

const written = new Map<string, string>();
/** A number out of a link, with the spaces that people in its country put in. Until the rules are there it is only digits. */
export function useWritten(): (digits: string) => string {
  const known = usePhones();
  return (digits) => {
    if (!known) return `+${digits}`;
    const made = written.get(digits) ?? (known.analyzePhone(`+${digits}`, fallbackCountry).international || `+${digits}`);
    written.set(digits, made);
    return made;
  };
}

let region: CountryCode | undefined;
function regionOfBrowser(): CountryCode {
  region ??= (() => {
    for (const language of navigator.languages ?? [navigator.language]) {
      try {
        const found = new Intl.Locale(language).region;
        if (isCountryCode(found)) return found;
      } catch {
        // Not a language tag.
      }
    }
    return fallbackCountry;
  })();
  return region;
}
const never = () => () => undefined;
const usual = () => fallbackCountry;
/** The country chosen last time, or the one the browser is set to. */
export function useHomeCountry(): CountryCode {
  const last = useLastCountry();
  const browser = useSyncExternalStore(never, regionOfBrowser, usual);
  return last ?? browser;
}

/** Numbers that the authorities of these countries keep free for films and examples. Nobody can be called there. */
const examples: Record<CountryCode, readonly [international: string, national: string]> = {
  US: ["+1 202 555 0143", "202 555 0143"],
  CA: ["+1 416 555 0143", "416 555 0143"],
  GB: ["+44 20 7946 0958", "020 7946 0958"],
  DE: ["+49 30 23125012", "030 23125012"],
  FR: ["+33 1 99 00 12 34", "01 99 00 12 34"],
  AU: ["+61 491 570 156", "0491 570 156"],
};
export const exampleOf = (country: CountryCode): { digits: string; international: string; national: string } | null => {
  const found = examples[country];
  return found ? { digits: found[0].replace(/\D/g, ""), international: found[0], national: found[1] } : null;
};
export const exampleCountries: readonly CountryCode[] = Object.keys(examples);
