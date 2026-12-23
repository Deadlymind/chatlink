"use client";
import { useMemo, useState } from "react";
import type { CountryCode } from "@/lib/countries";
import type { Table } from "@/lib/csv";
import { type Field, fields, type Mapping } from "@/lib/rows";
import { CountryPicker } from "@/parts/country";
import { AreaField, SelectField } from "@/parts/fields";
import { useLocale } from "@/use-locale";
import { type Found, fromText } from "./open";

const titles: Record<Field, string> = { phone: "Phone numbers", name: "Names", country: "Countries", message: "Words for each row", folder: "Folders" };
const nowhere = "-1";

/** Which column holds what. Most lists need nothing of it: the headings say it already. */
export function Columns({ table, mapping, country, onMap, onCountry }: { table: Table; mapping: Mapping; country: CountryCode; onMap: (mapping: Mapping) => void; onCountry: (country: CountryCode) => void }) {
  useLocale();
  const columns = table.head.map((name, at) => ({ value: String(at), label: name, own: true }));
  const pick = (field: Field, at: number) => {
    const next = { ...mapping, [field]: at };
    if (at < 0) delete next[field];
    onMap(next);
  };
  return (
    <>
      <div className="columns">
        {fields.map((field) => (
          <SelectField key={field} label={titles[field]} value={String(mapping[field] ?? nowhere)} options={[{ value: nowhere, label: "Not in the list" }, ...columns]} onPick={(value) => pick(field, Number(value))} />
        ))}
      </div>
      <div className="usual-country">
        <p>Numbers without a country are from here</p>
        <CountryPicker value={country} onPick={onCountry} />
      </div>
    </>
  );
}

/** Longer lists are for spreadsheets: a field with thousands of lines stutters. */
const mostLines = 400;
const quoted = (cell: string) => (/[",;|\t\r\n]|^\s|\s$/.test(cell) ? `"${cell.replaceAll('"', '""')}"` : cell);
export const asText = ({ head, rows }: Table): string => [head, ...rows].map((row) => row.map(quoted).join(", ")).join("\n");

/** The whole list as lines with commas, to change it by hand or to paste one in. */
export function AsText({ table, onTable }: { table: Table; onTable: (found: Found) => void }) {
  /** What is being typed stays as it is, as long as the table is the one made from it: that would put its own spaces and quotation marks. */
  const [typing, setTyping] = useState<{ text: string; table: Table } | null>(null);
  const long = table.rows.length > mostLines;
  const text = useMemo(() => (long ? "" : asText(table)), [long, table]);
  if (long) return <p className="hint">This list is too long to be shown as one text. Change single rows, or the file itself.</p>;
  return (
    <AreaField
      label="One line for each person, with commas in between"
      hint="The first line holds the headings."
      rows={8}
      wrap="off"
      spellCheck={false}
      dir="ltr"
      translate="no"
      value={typing?.table === table ? typing.text : text}
      onBlur={() => setTyping(null)}
      onText={(next) => {
        const found = fromText(next);
        setTyping({ text: next, table: found.table });
        onTable(found);
      }}
    />
  );
}
