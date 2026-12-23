"use client";
import { Check, CircleAlert } from "lucide-react";
import { type CSSProperties, useId, useRef } from "react";
import { t } from "@/i18n";
import { type CountryCode, countryName } from "@/lib/countries";
import { bringsCode, digitsOf, isRest } from "@/lib/digits";
import { readLink } from "@/lib/inspect";
import type { PhoneResult } from "@/lib/phone";
import { exampleOf, useHomeCountry, usePhones } from "@/link/phones";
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
  /** With `digits` when the number goes into a link that is there from the start, with a made-up number in it. */
  view: Pick<LinkView, "country" | "phone" | "state"> & Partial<Pick<LinkView, "digits">>;
  value: string;
  onWrite: (phone: string, country: CountryCode) => void;
  onChoose: (country: CountryCode) => void;
  /** The country of a number without a code, where that is not the one chosen last. */
  home?: CountryCode;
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
function Verdict({ view: { phone, state, country, digits }, id }: { view: NumberProps["view"]; id: string }) {
  const language = useLocale();
  let text = "";
  let tone = "";
  if (state === "example" && exampleOf(country)) text = t("This is an example number.");
  else if (state === "example" && digits) text = t("For now it is all zeros.");
  else if (state === "ready" && phone) {
    tone = phone.doubt ? "doubt" : "good";
    if (phone.doubt) text = t(phone.doubt);
    else if (phone.country && phone.country !== country) text = t("Detected country: {country}", { country: countryName(phone.country, language) });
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
export function NumberField({ view, value, onWrite, onChoose, home, onLink, id = "number", label = "WhatsApp number", onFocus, onBlur }: NumberProps) {
  useLocale();
  const told = useId();
  const phones = usePhones();
  const { country } = view;
  const last = useHomeCountry();
  const chosen = useRef<CountryCode | null>(null);
  const write = (text: string) => {
    // "+49 …" brings Germany along, but only for itself: the next number belongs to the country from before again.
    const isNext = bringsCode(value) && !bringsCode(text) && !isRest(value, text);
    const from = isNext ? (chosen.current ?? home ?? last) : country;
    onWrite(text, phones ? phones.countryAfter(text, from) : from);
  };
  return (
    <div className="number">
      <label htmlFor={id}>{label}</label>
      <div className="number-row">
        <CountryPicker
          value={country}
          onPick={(next) => {
            chosen.current = next;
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
            onLink(link.phone.international, link.phone.country ?? country, link.message);
          }}
          onFocus={onFocus}
          onBlur={onBlur}
        />
        <Verdict view={view} id={told} />
      </div>
    </div>
  );
}
