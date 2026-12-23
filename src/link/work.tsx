"use client";
import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { t } from "@/i18n";
import { copy, type Draft, toast, useClassicWork, useDraft, useHistory } from "@/kit";
import { type CountryCode, dialOf } from "@/lib/countries";
import { latinDigits } from "@/lib/digits";
import { rememberCountry, type SavedLink, takeClassicLinks, useSavedLinks } from "@/lib/links";
import type { PhoneResult } from "@/lib/phone";
import { gapsIn, wordsOf } from "@/lib/templates";
import { buildWaLink, type LinkParts, linkParts } from "@/lib/whatsapp";
import { useLocale } from "@/use-locale";
import { exampleOf, useHomeCountry, usePhone } from "./phones";
import { type Area, classicPart, classicWork, followed, fresh, isUntouched, type Own, type Part, readWork, shopName, withClassic, type Work } from "./seeds";

/**
 * One piece of work that all tools share: the number, the words, how the code looks, and the settings of
 * button, card and print. It has one history and one draft, so nothing is typed twice and nothing gets lost
 * on the way from page to page.
 */
type Change = Partial<Work> | ((now: Work) => Partial<Work>);
export type WorkTools = {
  work: Work;
  /** Changes with the same label in quick succession are one step to undo. */
  change: (area: Area, change: Change, label?: string) => void;
  undo: () => void;
  redo: () => void;
  /** The part of the work the last step belongs to, or null when there is none to undo. */
  undoable: Area | null;
  redoable: Area | null;
  draft: Draft;
  /** Throws all of it away, also on this device, and gives back what it was. */
  clear: () => Work | null;
  /** Puts it back. */
  bring: (work: Work) => void;
};
const Shared = createContext<WorkTools | null>(null);

export function WorkProvider({ children }: { children: ReactNode }) {
  const { value: work, set, undo: back, redo: forth, canUndo, canRedo, reset } = useHistory<Work>(fresh, 120);
  /** The parts that were taken back, latest last. */
  const [taken, setTaken] = useState<readonly Area[]>([]);
  /** From the first change on, everything is kept: also the way back to the beginning. */
  const [begun, setBegun] = useState(false);
  const bring = useCallback(
    (next: Work) => {
      reset(next);
      setTaken([]);
      setBegun(true);
    },
    [reset],
  );
  const draft = useDraft<Work>("work", begun ? work : null, (stored) => bring(readWork(stored)));

  const change = useCallback<WorkTools["change"]>(
    (area, next, label) => {
      setBegun(true);
      setTaken([]);
      set((now) => ({ ...now, ...(typeof next === "function" ? next(now) : next), area }), label && `${area} ${label}`);
    },
    [set],
  );
  // A message keeps its button for a while, and "Undo" in it has to know what is there now, not what was there then.
  const latest = useRef({ canUndo, canRedo, area: work.area });
  useEffect(() => {
    latest.current = { canUndo, canRedo, area: work.area };
  });
  const undo = useCallback(() => {
    if (!latest.current.canUndo) return;
    const { area } = latest.current;
    setTaken((list) => [...list, area]);
    back();
  }, [back]);
  const redo = useCallback(() => {
    if (!latest.current.canRedo) return;
    setTaken((list) => list.slice(0, -1));
    forth();
  }, [forth]);

  useEffect(takeClassicLinks, []);
  const kept = useSavedLinks().find(({ id }) => id === work.editing);
  const known = useRef(kept);
  useEffect(() => {
    const before = known.current;
    known.current = kept;
    // An older state only comes back with "Undo": then the words here stay.
    if (!before || !kept || before.id !== kept.id || kept.updatedAt < before.updatedAt) return;
    const news = followed(work, before, kept);
    if (Object.keys(news).length) change("keep", news);
  }, [kept, work, change]);

  const { forget } = draft;
  const clear = useCallback(() => {
    reset(fresh);
    setTaken([]);
    setBegun(false);
    void forget();
    return work === fresh ? null : work;
  }, [forget, reset, work]);

  const tools = useMemo<WorkTools>(
    () => ({ work, change, undo, redo, undoable: canUndo ? work.area : null, redoable: canRedo ? (taken.at(-1) ?? null) : null, draft, clear, bring }),
    [work, change, undo, redo, canUndo, canRedo, taken, draft, clear, bring],
  );
  return <Shared value={tools}>{children}</Shared>;
}

export function useWork(): WorkTools {
  const tools = useContext(Shared);
  if (!tools) throw new Error("useWork outside of WorkProvider");
  return tools;
}

/** For the page of the button, or of the card: follows the one that somebody has made in the classic design. */
export function useClassicPart(part: Part): void {
  const { work, change, draft } = useWork();
  const usual = useHomeCountry();
  useClassicWork(part, {
    ready: draft.ready,
    empty: isUntouched(work, part),
    read: () => classicWork(part, localStorage.getItem(classicPart[part])),
    open: (text) => change(part, (now) => withClassic(now, part, text, usual)),
  });
}

/**
 * example: nobody has typed a number yet, a made-up one stands in for it
 * reading: the rules for numbers are still loading
 * unfinished: this is no whole number yet
 * ready: a link that opens a chat
 */
export type State = "example" | "reading" | "unfinished" | "ready";
export type LinkView = {
  country: CountryCode;
  /** As it was typed. */
  typed: string;
  phone: PhoneResult | null;
  state: State;
  digits: string;
  /** The number with its spaces, as people read it. */
  written: string;
  message: string;
  parts: LinkParts;
  url: string;
};

/** The digits as far as they can be told, for showing a link that is still being typed. */
function digitsSoFar(typed: string, country: CountryCode, phone: PhoneResult | null): string {
  if (phone?.digits) return phone.digits;
  const plain = latinDigits(typed);
  const digits = plain.replace(/\D/g, "");
  if (/^[^\d+]*\+/.test(plain)) return digits;
  return digits.startsWith("00") ? digits.slice(2) : dialOf(country) + digits.replace(/^0/, "");
}

/** The number of one tool, or of the link when it has none of its own, together with words. */
export function useLink(message: string, own: Own | null = null): LinkView {
  const { work } = useWork();
  const home = useHomeCountry();
  const typed = (own ?? work).phone.trim();
  const chosen = (own ?? work).country;
  const country = chosen ?? (typed || exampleOf(home) ? home : "US");
  const phone = usePhone(typed, country);
  return useMemo(() => {
    let state: State = "example";
    if (typed) state = !phone ? "reading" : phone.status === "valid" || phone.status === "possible" ? "ready" : "unfinished";
    // Zeros after the country code: nobody has such a number, and everybody sees that it stands for one.
    const example = state === "example" ? (exampleOf(country) ?? { digits: `${dialOf(country)}0000000000`, international: `+${dialOf(country)} 0000000000` }) : null;
    const digits = example?.digits ?? digitsSoFar(typed, country, phone);
    return { country, typed, phone, state, digits, written: example?.international || phone?.international || `+${digits}`, message, parts: linkParts(digits, message), url: buildWaLink(digits, message) };
  }, [typed, phone, country, message]);
}

/** The words of the link in the language of the page. */
export function useMessage(): string {
  useLocale();
  return wordsOf(useWork().work.words);
}

/** Before a link leaves the page: is it one that opens a chat? If not, says why and goes to the number. */
export function isReal({ state, phone }: Pick<LinkView, "state" | "phone">, field = "number"): boolean {
  if (state === "ready") return true;
  const text = state === "example" ? t("This is a made-up number. Write yours first.") : state === "reading" ? t("One moment, the number is still being checked.") : phone?.message ? t(phone.message) : t("Enter a valid phone number.");
  toast(text, { id: "number" });
  const input = document.getElementById(field);
  input?.scrollIntoView({ block: "center", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  input?.focus({ preventScroll: true });
  return false;
}

/** Copies a link. A gap that nobody has filled is said right away, because the customer is going to read it. */
export function copyLink(url: string, message: string): void {
  const [gap] = gapsIn(message);
  void copy(url, gap ? t("Link copied. Your customer reads {gap} in it.", { gap: `{${gap}}` }) : t("Link copied"));
}

/** What stands above the chat on the customer's phone. Without a card of their own it is the number, as in WhatsApp. */
export function useShop({ state }: Pick<LinkView, "state">): string {
  const { work } = useWork();
  return shopName(work) || (state === "example" ? "Santos Bakery" : "");
}

/** Everything that changes the number, the same way on every page. */
export function useNumber(): { write: (phone: string, country: CountryCode) => void; choose: (country: CountryCode) => void } {
  const { change } = useWork();
  return useMemo(
    () => ({
      write: (phone, country) => change("number", { phone, country }, "typing"),
      choose: (country) => {
        rememberCountry(country);
        change("number", { country });
      },
    }),
    [change],
  );
}

/** A saved link opened again, with everything that belongs to it. */
export const workOf = (link: SavedLink): Partial<Work> => ({ country: link.country, phone: link.phoneInput, words: { text: link.message }, label: link.label, folder: link.folder ?? "", editing: link.id });
