"use client";
import { NumberField } from "@/parts/number";
import { useHomeCountry } from "./phones";
import type { Own } from "./seeds";
import { type LinkView, useNumber, useWork } from "./work";
import "./fields.css";

/**
 * The number of a tool. Usually it is the one of the link, so that nobody types it twice; a button or a card
 * can have another one, for somebody else in the shop.
 */
export function ToolNumber({ area, view, only }: { area: "button" | "card"; view: LinkView; /** What the way to another number is called. */ only: string }) {
  const { work, change } = useWork();
  const shared = useNumber();
  const home = useHomeCountry();
  const { own } = work[area];
  const give = (next: Own | null, label?: string) => change(area, (now) => (area === "button" ? { button: { ...now.button, own: next } } : { card: { ...now.card, own: next } }), label);
  return (
    <div className="tool-number">
      <div className="bubble them number-bubble">
        <NumberField
          label={own ? only : "Your WhatsApp number"}
          view={view}
          value={own ? own.phone : work.phone}
          onWrite={own ? (phone, country) => give({ phone, country }, "number") : shared.write}
          onChoose={own ? (country) => give({ ...own, country }) : shared.choose}
        />
      </div>
      <button type="button" className="link-btn" onClick={() => give(own ? null : { phone: "", country: work.country ?? home })}>
        {own ? "Take the number of the link again" : "Use another number here"}
      </button>
    </div>
  );
}
