"use client";
import { Check, CircleAlert } from "lucide-react";
import { type CSSProperties, useId, useRef } from "react";
import { t } from "@/i18n";
import { type CountryCode, countryName } from "@/lib/countries";
import { bringsCode, digitsOf } from "@/lib/digits";
import { readLink } from "@/lib/inspect";
import type { PhoneResult } from "@/lib/phone";
import { exampleOf, usePhones } from "@/link/phones";
import type { LinkView } from "@/link/work";
import { useLocale } from "@/use-locale";
import { CountryPicker } from "./country";
import "./number.css";

/** How wide a number gets, in digits: signs and spaces between them are narrower. */
const roomFor = (text: string): number => {
  const digits = digitsOf(text).length;
  return digits + (text.length - digits) * 0.7;
};

export type NumberProps = {
  view: Pick<LinkView, "country" | "phone" | "state">;
  value: string;
  onWrite: (phone: string, country: CountryCode) => void;
  onChoose: (country: CountryCode) => void;
  /** Somebody pasted a whole link: its words come along. */
  onLink?: (phone: string, country: CountryCode, message: string) => void;
  id?: string;
  label?: string;
  onFocus?: () => void;
  onBlur?: () => void;
};

/** Still being typed, most likely: no reason for an alarm. */
const isShort = (phone: PhoneResult): boolean => phone.message === "This number looks too short.";

/** What to say about a number while it is being typed: nothing too early, and never "valid" when it is only possible. */
function Verdict({ view: { phone, state, country }, id }: { view: NumberProps["view"]; id: string }) {
  const language = useLocale();
  let text = "";
  let tone = "";
  if (state === "example" && exampleOf(country)) text = t("This is an example number.");
  else if (state === "ready" && phone) {
    tone = phone.status === "valid" ? "good" : "doubt";
    if (phone.status === "valid" && phone.country && phone.country !== country) text = t("Detected country: {country}", { country: countryName(phone.country, language) });
    else text = phone.landline ? t("Valid landline number. On WhatsApp it only works with the Business app.") : t(phone.message);
  } else if (state === "unfinished" && phone) {
    text = t(phone.message);
    tone = isShort(phone) ? "" : "doubt";
  }
  return (
    <p id={id} className={`verdict ${tone}`} role="status" data-user-content="">
      {tone === "good" ? <Check size={20} strokeWidth={3} aria-hidden="true" /> : tone ? <CircleAlert size={20} strokeWidth={2.25} aria-hidden="true" /> : null}
      {text ? <span>{text}</span> : null}
    </p>
  );
}

/** The country, the number, and whether both fit together. */
export function NumberField({ view, value, onWrite, onChoose, onLink, id = "number", label = "WhatsApp number", onFocus, onBlur }: NumberProps) {
  useLocale();
  const told = useId();
  const phones = usePhones();
  const { country } = view;
  /** The country chosen by hand, as long as a number with a code of its own has put another one in its place. */
  const lent = useRef<CountryCode | null>(null);
  const bring = (next: CountryCode) => {
    const home = lent.current ?? country;
    lent.current = next === home ? null : home;
    return next;
  };
  const write = (text: string) => {
    // "+49 …" brings Germany along. The next number without a code belongs to the country from before again.
    const from = bringsCode(text) ? country : (lent.current ?? country);
    onWrite(text, bring(phones ? phones.countryAfter(text, from) : from));
  };
  return (
    <div className="number">
      <label htmlFor={id}>{label}</label>
      <div className="number-row">
        <CountryPicker
          value={country}
          onPick={(next) => {
            lent.current = null;
            onChoose(next);
          }}
        />
        <input
          id={id}
          type="tel"
          dir="ltr"
          inputMode="tel"
          autoComplete="tel"
          enterKeyHint="next"
          maxLength={60}
          placeholder={exampleOf(country)?.national ?? t("Phone number")}
          value={value}
          data-long={value.length > 13 ? "" : undefined}
          style={{ "--signs": roomFor(value) } as CSSProperties}
          aria-describedby={told}
          aria-invalid={view.state === "unfinished" && view.phone && !isShort(view.phone) ? true : undefined}
          onChange={(event) => write(event.target.value)}
          onPaste={(event) => {
            const text = event.clipboardData.getData("text");
            if (!phones || !onLink || !/wa\.me|whatsapp/i.test(text)) return;
            const link = readLink(text, country, phones.analyzePhone);
            if (!link.phone || !link.clean) return;
            event.preventDefault();
            onLink(link.phone.international, bring(link.phone.country ?? country), link.message);
          }}
          onFocus={onFocus}
          onBlur={onBlur}
        />
        <Verdict view={view} id={told} />
      </div>
    </div>
  );
}
