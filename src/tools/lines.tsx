"use client";
import { Check, Copy, Search } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { t } from "@/i18n";
import { copy, find, useCommands } from "@/kit";
import { LinkFields } from "@/link/fields";
import { UndoButtons } from "@/link/undo";
import { isReal, useLink, useMessage, useWork } from "@/link/work";
import { categories, type Category, gapsIn, inLanguage, sample, type Template, templates } from "@/lib/templates";
import { CustomerPhone } from "@/parts/customer";
import { Choice } from "@/parts/fields";
import { Gapped } from "@/parts/gapped";
import { Desk } from "@/shell/desk";
import { useLocale } from "@/use-locale";
import { answerTo } from "./answer";
import "./lines.css";

const all = Object.keys(categories) as Category[];
type Filter = Category | "all";

export function LinesTool() {
  useLocale();
  const { work, change } = useWork();
  const message = useMessage();
  const view = useLink(message);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const example = work.words.template === sample.id;
  const found = find(templates, query, (one) => [t(one.title), inLanguage(one.body), one.title, one.body, t(categories[one.category])]);
  const groups = all.filter((category) => filter === "all" || filter === category).map((category) => ({ category, lines: found.filter((line) => line.category === category) }));
  const shown = groups.filter(({ lines }) => lines.length);

  const take = (line: Template) => {
    const gaps = gapsIn(line.body).length;
    change("words", { words: { text: "", template: line.id }, editing: null });
    // On a phone the bubble is further down the page, and the gaps want to be filled.
    requestAnimationFrame(() => {
      const target = document.querySelector<HTMLElement>(gaps ? ".link-fields .gaps input" : "#words");
      target?.scrollIntoView({ block: "center", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
      target?.focus({ preventScroll: true });
    });
  };
  const copyLink = () => {
    if (isReal(view)) void copy(view.url, t("Link copied"));
  };
  useCommands([{ id: "copy-link", title: "Copy link", group: "Result", keys: ["mod+s", "mod+enter"], run: copyLink }]);

  return (
    <Desk
      className="lines-desk"
      title="Opening lines"
      lead="The first sentence is the hardest one. Take one of these, fill its gaps, and your customer only has to tap send."
      tools={<UndoButtons areas={["number", "words", "keep"]} />}
      controls={<LinkFields view={view} message={message} />}
      stage={
        <div className="lines-stage">
          <div className="lines-find">
            <div className="find">
              <Search size={20} aria-hidden="true" />
              <input data-search-field="" type="search" autoComplete="off" value={query} aria-label="Search templates" placeholder="Search templates…" onChange={(event) => setQuery(event.target.value)} />
            </div>
            <Choice<Filter> label="Occasion" value={filter} options={[{ value: "all", label: "All" }, ...all.map((value) => ({ value, label: categories[value] }))]} onPick={setFilter} />
          </div>
          {shown.map(({ category, lines }) => (
            <section key={category}>
              <h2>{categories[category]}</h2>
              <ul>
                {lines.map((line) => {
                  const taken = work.words.template === line.id;
                  return (
                    <li key={line.id}>
                      <h3>{line.title}</h3>
                      <div className="bubble you">
                        <Gapped text={inLanguage(line.body)} />
                      </div>
                      <div className="line-actions">
                        <button type="button" className="btn small paper" aria-pressed={taken} aria-label={t("Use {title}", { title: t(line.title) })} onClick={() => take(line)}>
                          {taken ? <Check size={18} strokeWidth={3} aria-hidden="true" /> : null}
                          <span>{taken ? "In your bubble" : "Use"}</span>
                        </button>
                        <button type="button" className="icon-btn" aria-label={t("Copy the text of {title}", { title: t(line.title) })} title={t("Copy text")} onClick={() => void copy(inLanguage(line.body), t("Message copied"))}>
                          <Copy size={20} strokeWidth={2.25} aria-hidden="true" />
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
          {shown.length ? null : (
            <div role="status" className="lines-none">
              <p>No templates match your search.</p>
              <button
                type="button"
                className="btn paper"
                onClick={() => {
                  setQuery("");
                  setFilter("all");
                }}
              >
                Show all lines
              </button>
            </div>
          )}
        </div>
      }
      main={{ label: "Copy link", run: copyLink }}
      more={
        <>
          <Link className="btn paper" href="/">
            Name and save it
          </Link>
          <Link className="btn paper" href="/qr-code/">
            Make a QR code
          </Link>
        </>
      }
      phone={<CustomerPhone message={message} name={work.label.trim() || (example ? "Santos Bakery" : "")} number={view.phone?.international || `+${view.digits}`} answer={answerTo(example)} />}
    />
  );
}
