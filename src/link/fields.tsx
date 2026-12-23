"use client";
import { BookOpen, Search } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { t } from "@/i18n";
import { plainWords } from "@/lib/format";
import { pickLinks, type SavedLink, useSavedLinks } from "@/lib/links";
import { sample, withFill } from "@/lib/templates";
import { Composer } from "@/parts/composer";
import { NumberField } from "@/parts/number";
import { Pop } from "@/parts/pop";
import { useLocale } from "@/use-locale";
import { linkTitle } from "./keep";
import { type LinkView, useNumber, useWork, workOf } from "./work";
import "./fields.css";

/** Saved links with a search, to go on with one of them. */
export function SavedPick({ onPick }: { onPick: (link: SavedLink) => void }) {
  useLocale();
  const links = useSavedLinks();
  const [query, setQuery] = useState("");
  const found = pickLinks(links, query, null, "newest").slice(0, 60);
  return (
    <Pop
      label={t("My links")}
      button={(opener) => (
        <button type="button" className="link-btn" {...opener}>
          <BookOpen size={18} strokeWidth={2.25} aria-hidden="true" />
          <span>Take one of my links</span>
        </button>
      )}
    >
      {(close) =>
        links.length ? (
          <div className="lines">
            <div className="find">
              <Search size={20} aria-hidden="true" />
              <input data-first="" type="search" autoComplete="off" value={query} aria-label="Search my links" placeholder="Search links…" onChange={(event) => setQuery(event.target.value)} />
            </div>
            <ul>
              {found.map((link) => (
                <li key={link.id}>
                  <button
                    type="button"
                    data-user-content=""
                    onClick={() => {
                      onPick(link);
                      close();
                    }}
                  >
                    <span dir="auto">{linkTitle(link)}</span>
                    <span dir="auto">{plainWords(link.message).replace(/\n+/g, " ") || `+${link.digits}`}</span>
                  </button>
                </li>
              ))}
            </ul>
            {found.length ? null : (
              <p role="status" className="hint">
                No links match your search.
              </p>
            )}
          </div>
        ) : (
          <p className="hint">
            Links you save appear here. They&apos;re stored only in this browser. <Link href="/">Make a link</Link>
          </p>
        )
      }
    </Pop>
  );
}

/** The number and the words of the link, small enough for the side of a desk. */
export function LinkFields({ view, message, label = "What your customer will say" }: { view: LinkView; message: string; label?: string }) {
  const { work, change } = useWork();
  const number = useNumber();
  return (
    <div className="link-fields">
      <div className="bubble them number-bubble">
        <NumberField
          label="Your WhatsApp number"
          view={view}
          value={work.phone}
          onWrite={number.write}
          onChoose={number.choose}
          onLink={(phone, country, words) => change("number", { phone, country, words: { text: words } })}
        />
      </div>
      <div className="bubble you words-bubble">
        <Composer
          label={label}
          message={message}
          base={work.words.base}
          fills={work.words.fills}
          onMessage={(text, step) => change("words", { words: { text } }, step)}
          onFill={(gap, value) => change("words", (now) => ({ words: withFill(now.words, gap, value) }), `gap ${gap}`)}
          onTemplate={(template) => change("words", { words: { text: "", template } })}
          example={work.words.template === sample.id}
        />
      </div>
      <SavedPick onPick={(link) => change("words", workOf(link))} />
    </div>
  );
}
