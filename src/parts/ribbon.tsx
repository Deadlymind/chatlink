"use client";
import { useState } from "react";
import { t } from "@/i18n";
import type { LinkParts } from "@/lib/whatsapp";
import type { Part } from "@/qr/draw";
import { useLocale } from "@/use-locale";
import "./ribbon.css";

const names: Record<Part, string> = { address: "opens the chat", number: "with this number", words: "and these words" };
const order: readonly Part[] = ["address", "number", "words"];

/**
 * The link as three pieces that hold on to each other. Pointing at one of them, or going there with the
 * keyboard, lights up what it belongs to; a tap keeps it lit.
 */
export function Ribbon({ parts, lit, onLight }: { parts: LinkParts; lit: Part | null; onLight: (part: Part | null) => void }) {
  useLocale();
  const [held, setHeld] = useState<Part | null>(null);
  const [whole, setWhole] = useState(false);
  const long = parts.words.length > 60;
  return (
    <div className="ribbon-row">
      <div className={`ribbon${whole ? " whole" : ""}`} dir="ltr">
        {order.map((part) =>
          parts[part] ? (
            <div key={part} className={`link-${part}${lit === part ? " lit" : ""}`} onPointerEnter={(event) => event.pointerType === "mouse" && onLight(part)} onPointerLeave={(event) => event.pointerType === "mouse" && onLight(held)}>
              <button
                type="button"
                aria-pressed={held === part}
                onFocus={() => onLight(part)}
                onBlur={() => onLight(held)}
                onClick={() => {
                  const next = held === part ? null : part;
                  setHeld(next);
                  onLight(next);
                }}
              >
                <span translate="no">{parts[part]}</span>
              </button>
              <p dir="auto">{t(names[part])}</p>
            </div>
          ) : null,
        )}
      </div>
      {long ? (
        <button type="button" className="link-btn ribbon-more" aria-expanded={whole} onClick={() => setWhole(!whole)}>
          {whole ? "Show less" : "Show the whole link"}
        </button>
      ) : null}
    </div>
  );
}
