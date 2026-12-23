"use client";
import { CircleAlert, Info } from "lucide-react";
import { useRouter } from "next/navigation";
import { type ReactNode, useMemo, useState } from "react";
import { plural, t } from "@/i18n";
import { copy, toast, useDraft } from "@/kit";
import { useHomeCountry, usePhones } from "@/link/phones";
import { useWork } from "@/link/work";
import { type CountryCode, isCountryCode } from "@/lib/countries";
import { type Kind, needsYou, type Reading, readLink } from "@/lib/inspect";
import { linkParts } from "@/lib/whatsapp";
import { CountryPicker } from "@/parts/country";
import { Ribbon } from "@/parts/ribbon";
import type { Part } from "@/qr/draw";
import { useLocale } from "@/use-locale";
import "./reader.css";

/** A link to start with, already read on the server, so that the first picture shows a whole answer. */
export type Sample = { text: string; reading: Reading };

const other: Partial<Record<Kind, string>> = {
  number: "This is a number, not a link yet. Here is the link that belongs to it.",
  share: "This link has words but no number. WhatsApp then asks whom to send them to: good for a share button, wrong for customers who want to reach you.",
  code: "This is a short link from the WhatsApp Business app. The number and the words behind it are only known to WhatsApp.",
  group: "This is an invitation to a group, not a chat with one number.",
  channel: "This leads to a WhatsApp channel, not to a chat.",
  catalogue: "This leads to a product or a catalogue in WhatsApp, not to a chat.",
  elsewhere: "This link does not lead to WhatsApp.",
  nothing: "There is no link in it.",
};

function verdict({ kind, faults }: Reading): string {
  const found = other[kind];
  if (found) return t(found);
  const grave = faults.filter((fault) => fault.grave).length;
  if (grave) return plural(grave, "{count} thing is wrong with it.", "{count} things are wrong with it.");
  return faults.length ? t("It works, but it could be better.") : t("Nothing is wrong with it.");
}

/** What was found, one line for each. */
function Points({ faults }: { faults: Reading["faults"] }) {
  return (
    <ul>
      {faults.map((fault) => (
        <li key={fault.id} data-user-content="">
          {fault.grave ? <CircleAlert size={22} strokeWidth={2.25} role="img" aria-label={t("Serious")} /> : <Info size={22} strokeWidth={2.25} role="img" aria-label={t("Note")} />}
          <span>{t(fault.text, fault.values)}</span>
        </li>
      ))}
    </ul>
  );
}

export type ReaderState = {
  text: string;
  write: (text: string) => void;
  /** Puts something else in the place of what was pasted, null for the example, with a way back. */
  swap: (text: string | null) => void;
  /** True as long as it is the example. */
  example: boolean;
  country: CountryCode;
  choose: (country: CountryCode) => void;
  reading: Reading | null;
  /** Before something of it leaves the page: false, with a word about it, as long as it is only the example. */
  mine: () => boolean;
};

export function useReader(sample: Sample): ReaderState {
  const phones = usePhones();
  const home = useHomeCountry();
  const [own, setOwn] = useState<{ text: string; country: CountryCode | null } | null>(null);
  // Written on the start page, still there on the page of its own.
  useDraft("read", own, (stored) => {
    if (typeof stored?.text === "string") setOwn({ text: stored.text, country: isCountryCode(stored.country) ? stored.country : null });
  });
  const country = own?.country ?? home;
  const text = own?.text ?? sample.text;
  const reading = useMemo(() => {
    if (!own) return sample.reading;
    return phones ? readLink(own.text, country, phones.analyzePhone) : null;
  }, [own, country, phones, sample]);
  return {
    text,
    write: (next) => setOwn({ text: next, country: own?.country ?? null }),
    swap: (next) => {
      if (own?.text.trim()) toast(t("Your link was replaced."), { id: "swapped", action: { label: t("Undo"), onClick: () => setOwn(own) } });
      setOwn(next === null ? null : { text: next, country: null });
    },
    example: !own,
    country,
    choose: (next) => setOwn({ text, country: next }),
    reading,
    mine: () => {
      if (own) return true;
      toast(t("This is only the example. Paste your own link first."), { id: "example" });
      document.getElementById("pasted")?.focus();
      return false;
    },
  };
}

/** The link as it was found, each piece in the colour of what it is. */
function Pieces({ reading }: { reading: Reading }) {
  return (
    <p className="pieces" dir="ltr" translate="no" data-user-content="">
      {reading.pieces.map(({ part, text }, at) => (
        <span key={at} className={`piece-${part}`}>
          {text}
        </span>
      ))}
    </p>
  );
}

/** Where the link goes in. */
export function ReaderIn({ state, children }: { state: ReaderState; children?: ReactNode }) {
  useLocale();
  const { text, write, swap, example } = state;
  return (
    <div className="reader-in">
      <div className="bubble them">
        <label htmlFor="pasted">Your link</label>
        <textarea id="pasted" dir="ltr" translate="no" spellCheck={false} autoComplete="off" rows={4} maxLength={20_000} value={text} placeholder={t("Paste a link, a whole message with a link in it, or a piece of your website.")} onFocus={(event) => example && event.target.select()} onChange={(event) => write(event.target.value)} />
      </div>
      <div className="reader-tools">
        {example ? <p>This is an example. Click into it and paste your own link.</p> : null}
        {children}
        {example ? null : (
          <button type="button" className="link-btn" onClick={() => swap(null)}>
            Show the example again
          </button>
        )}
      </div>
    </div>
  );
}

/** Whatever is wrong with it, and the link as it should have been. */
export function ReaderOut({ state, copying = true, children }: { state: ReaderState; /** False where another button copies the link. */ copying?: boolean; children?: ReactNode }) {
  useLocale();
  const { text, country, choose, reading, mine } = state;
  const { change } = useWork();
  const router = useRouter();
  const [lit, setLit] = useState<Part | null>(null);
  const clean = reading?.clean ?? null;
  const parts = useMemo(() => (reading && clean ? linkParts(reading.phone?.digits ?? "", reading.message) : null), [reading, clean]);
  const open = reading?.faults.filter(needsYou) ?? [];
  const grave = reading?.faults.filter((fault) => fault.grave) ?? [];
  const notes = reading?.faults.filter((fault) => !fault.grave) ?? [];
  const takeOver = () => {
    if (!reading || !mine()) return;
    change("number", { ...(reading.phone ? { phone: reading.phone.international, country: reading.phone.country ?? country } : {}), words: { text: reading.message }, label: "", folder: "", editing: null });
    if (location.pathname === "/") document.getElementById("generator")?.scrollIntoView();
    else router.push("/");
  };
  return (
    <div className="reader-out" role="region" aria-label={t("What we found")} aria-live="polite">
      {text.trim() && reading ? (
        <>
          <div className="bubble you">
            <h3>{verdict(reading)}</h3>
            {reading.pieces.length ? <Pieces reading={reading} /> : null}
            {grave.length ? <Points faults={grave} /> : null}
            {grave.length && notes.length ? <h4>Worth changing too</h4> : null}
            {notes.length ? <Points faults={notes} /> : null}
            {reading.needsCountry ? (
              <div className="reader-country">
                <span>Country of the number</span>
                <CountryPicker value={country} onPick={choose} />
              </div>
            ) : null}
          </div>
          {clean && parts ? (
            <div className="bubble you clean">
              <h3>{reading.faults.length ? (open.length ? "Clean, but check the points above" : "The same link, repaired") : reading.kind === "number" ? "The link" : "The link in its parts"}</h3>
              <Ribbon parts={parts} lit={lit} onLight={setLit} />
              {reading.message ? null : <p className="hint">No words are filled in.</p>}
              <div className="reader-actions">
                {copying ? (
                  <button type="button" className="btn go" onClick={() => void (mine() && copy(clean, t("Link copied")))}>
                    Copy link
                  </button>
                ) : null}
                <button type="button" className="btn paper" onClick={takeOver}>
                  Change number or words
                </button>
              </div>
              {children}
            </div>
          ) : null}
        </>
      ) : (
        <div className="bubble you">
          <h3>{reading ? "Waiting for a link" : "One moment"}</h3>
          <p>Paste one into the first bubble. A whole mail, a page of code or a bare phone number is fine too.</p>
        </div>
      )}
    </div>
  );
}
