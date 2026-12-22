"use client";
import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { t } from "@/i18n";
import { type Draft, toast, useDraft, useHistory } from "@/kit";
import { type CountryCode, dialOf } from "@/lib/countries";
import { rememberCountry, type SavedLink } from "@/lib/links";
import type { PhoneResult } from "@/lib/phone";
import { readOld } from "@/lib/storage";
import { wordsOf } from "@/lib/templates";
import { buildWaLink, type LinkParts, linkParts } from "@/lib/whatsapp";
import { useLocale } from "@/use-locale";
import { exampleOf, useHomeCountry, usePhone } from "./phones";
import { type Area, fresh, fromFirstVersion, type Own, readWork, type Work } from "./seeds";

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
  const { value: work, set, amend, undo: back, redo: forth, canUndo, canRedo, reset } = useHistory<Work>(fresh, 120);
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

  // The first version kept button and card in localStorage. Once, when there is no work of this version yet, it moves in.
  const looked = useRef(false);
  useEffect(() => {
    if (!draft.ready || looked.current) return;
    looked.current = true;
    if (draft.savedAt !== null) return;
    const old = fromFirstVersion(readOld("chatlink:button:v1"), readOld("chatlink:card:v1"));
    if (!old) return;
    amend((now) => ({
      ...now,
      button: now.button === fresh.button && old.button ? old.button : now.button,
      card: now.card === fresh.card && old.card ? old.card : now.card,
      ...(now.phone === "" && now.country === null && old.phone ? { phone: old.phone, country: old.country ?? null } : {}),
    }));
  }, [draft.ready, draft.savedAt, amend]);

  const change = useCallback<WorkTools["change"]>(
    (area, next, label) => {
      setBegun(true);
      setTaken([]);
      set((now) => ({ ...now, ...(typeof next === "function" ? next(now) : next), area }), label && `${area} ${label}`);
    },
    [set],
  );
  const undo = useCallback(() => {
    if (!canUndo) return;
    setTaken((list) => [...list, work.area]);
    back();
  }, [back, canUndo, work.area]);
  const redo = useCallback(() => {
    if (!canRedo) return;
    setTaken((list) => list.slice(0, -1));
    forth();
  }, [forth, canRedo]);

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
  message: string;
  parts: LinkParts;
  url: string;
};

/** The digits as far as they can be told, for showing a link that is still being typed. */
function digitsSoFar(typed: string, country: CountryCode, phone: PhoneResult | null): string {
  if (phone?.digits) return phone.digits;
  const digits = typed.replace(/\D/g, "");
  if (/^\s*\+/.test(typed)) return digits;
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
    const digits = state === "example" ? (exampleOf(country)?.digits ?? `${dialOf(country)}0000000000`) : digitsSoFar(typed, country, phone);
    return { country, typed, phone, state, digits, message, parts: linkParts(digits, message), url: buildWaLink(digits, message) };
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
