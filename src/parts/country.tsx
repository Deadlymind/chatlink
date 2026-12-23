"use client";
import { ChevronDown, Search } from "lucide-react";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { t } from "@/i18n";
import { countriesIn, type Country, type CountryCode, countryName, dialOf, findCountries, flagOf, popularCountries } from "@/lib/countries";
import { useLocale } from "@/use-locale";
import { Pop } from "./pop";
import "./fields.css";
import "./country.css";

function Flag({ code }: { code: CountryCode }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img className="flag" src={flagOf(code)} alt="" width={27} height={18} loading="lazy" decoding="async" />;
}

function List({ value, onPick }: { value: CountryCode; onPick: (code: CountryCode) => void }) {
  const language = useLocale();
  const id = useId();
  const [query, setQuery] = useState("");
  const [at, setAt] = useState(0);
  const list = useRef<HTMLUListElement>(null);
  const all = countriesIn(language);
  const groups = useMemo<{ title: string; from: number; items: readonly Country[] }[]>(() => {
    // Not put off until later: Enter right after the last letter has to pick what these letters find.
    if (query.trim()) return [{ title: "", from: 0, items: findCountries(all, query, navigator.languages) }];
    const top = popularCountries.flatMap((code) => all.find((one) => one.code === code) ?? []);
    return [
      { title: "Popular", from: 0, items: top },
      { title: "All countries", from: top.length, items: all },
    ];
  }, [all, query]);
  const flat = useMemo(() => groups.flatMap(({ items }) => items), [groups]);
  const active = Math.min(at, flat.length - 1);

  useEffect(() => {
    list.current?.querySelector(`[data-at="${active}"]`)?.scrollIntoView({ block: "nearest" });
  }, [active]);

  return (
    <>
      <div className="find">
        <Search size={20} aria-hidden="true" />
        <input
          data-first=""
          type="search"
          role="combobox"
          aria-expanded="true"
          aria-controls={id}
          aria-activedescendant={flat.length ? `${id}-${active}` : undefined}
          aria-label="Search country or code…"
          placeholder="Search country or code…"
          autoComplete="off"
          spellCheck={false}
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            setAt(0);
          }}
          onKeyDown={(event) => {
            const steps: Record<string, number> = { ArrowDown: 1, ArrowUp: -1, PageDown: 8, PageUp: -8 };
            if (event.key in steps && flat.length) {
              event.preventDefault();
              setAt(Math.min(flat.length - 1, Math.max(0, active + steps[event.key])));
            } else if (event.key === "Enter" && flat[active]) {
              event.preventDefault();
              onPick(flat[active].code);
            }
          }}
        />
      </div>
      {flat.length ? (
        <ul ref={list} id={id} role="listbox" aria-label={t("All countries")} className="countries">
          {groups.map(({ title, from, items }) => (
            <li key={title} role="presentation">
              {title ? <p aria-hidden="true">{title}</p> : null}
              <ul role="group" aria-label={title ? t(title) : t("All countries")}>
                {items.map((country, step) => {
                  const own = from + step;
                  return (
                    // The field above has the keyboard; the rows are for the mouse and for reading out.
                    <li key={country.code} id={`${id}-${own}`} data-at={own} role="option" aria-selected={country.code === value} className={own === active ? "active" : undefined} onClick={() => onPick(country.code)}>
                      <Flag code={country.code} />
                      <span data-user-content="">{country.name}</span>
                      <span dir="ltr" translate="no">
                        +{country.dial}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </li>
          ))}
        </ul>
      ) : (
        <p id={id} role="status" className="hint">
          No country found.
        </p>
      )}
    </>
  );
}

/** The flag and the dial code in front of a number; a list of all countries hangs on it. */
export function CountryPicker({ value, onPick }: { value: CountryCode; onPick: (code: CountryCode) => void }) {
  const language = useLocale();
  const name = countryName(value, language);
  return (
    <Pop
      label={t("All countries")}
      className="country-pop"
      button={(opener) => (
        <button type="button" className="country" {...opener} aria-label={`+${dialOf(value)}, ${name}. ${t("Change country")}`}>
          <Flag code={value} />
          <span dir="ltr" translate="no">
            +{dialOf(value)}
          </span>
          <ChevronDown size={18} strokeWidth={2.5} aria-hidden="true" />
        </button>
      )}
    >
      {(close) => (
        <List
          value={value}
          onPick={(code) => {
            onPick(code);
            close();
          }}
        />
      )}
    </Pop>
  );
}
