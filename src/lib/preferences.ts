"use client";

import { useSyncExternalStore } from "react";
import type { CountryCode } from "libphonenumber-js";
import { createLocalStore } from "./storage";
import { DEFAULT_COUNTRY, isCountryCode } from "./countries";

const countryStore = createLocalStore<string | null>("chatlink:country", null, (v) =>
  typeof v === "string" ? v : null,
);

export function rememberCountry(code: CountryCode) {
  countryStore.write(code);
}

function guessFromBrowser(): CountryCode {
  const langs = typeof navigator !== "undefined" ? navigator.languages ?? [navigator.language] : [];
  for (const lang of langs) {
    const region = lang?.split("-")[1];
    if (region && isCountryCode(region)) return region.toUpperCase() as CountryCode;
  }
  return DEFAULT_COUNTRY;
}

let browserGuess: CountryCode | null = null;
function getClientCountry(): CountryCode {
  const saved = countryStore.read();
  if (saved && isCountryCode(saved)) return saved as CountryCode;
  browserGuess ??= guessFromBrowser();
  return browserGuess;
}

/** Last used country, or the browser's region. Server render always uses the default. */
export function usePreferredCountry(): CountryCode {
  return useSyncExternalStore(countryStore.subscribe, getClientCountry, () => DEFAULT_COUNTRY);
}

const noop = () => () => {};
/** Read a query parameter after hydration without forcing a Suspense boundary. */
export function useQueryParam(name: string): string | null {
  return useSyncExternalStore(
    noop,
    () => new URLSearchParams(window.location.search).get(name),
    () => null,
  );
}
