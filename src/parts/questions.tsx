"use client";
import { t } from "@/i18n";
import type { Faq } from "@/lib/faq";
import { useLocale } from "@/use-locale";
import "./questions.css";

const address = /(https?:\/\/[^\s,;)]*[^\s,;).]|\?\w+=)/;

/** Questions and answers as they would stand in a chat. The first one is open, so that one sees how it works. */
export function Questions({ items, open = 1 }: { items: readonly Faq[]; open?: number }) {
  useLocale();
  return (
    <div className="questions">
      {items.map(({ q, a }, at) => (
        <details key={q} open={at < open}>
          <summary>
            <span className="bubble them">{q}</span>
          </summary>
          <p className="bubble you" data-user-content="">
            {t(a)
              .split(address)
              // Addresses stay in one piece, and run from left to right in every language.
              .map((part, index) => (index % 2 ? <bdi key={index} dir="ltr" className="unbroken">{part}</bdi> : part))}
          </p>
        </details>
      ))}
    </div>
  );
}
