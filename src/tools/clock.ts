"use client";
import { useSyncExternalStore } from "react";

const listen = (tick: () => void) => {
  const timer = setInterval(tick, 15_000);
  return () => clearInterval(timer);
};
const minute = () => Math.floor(Date.now() / 60_000);
/** The time in whole minutes since 1970, or null while the page is still being put together. */
export const useMinute = (): number | null => useSyncExternalStore<number | null>(listen, minute, () => null);
