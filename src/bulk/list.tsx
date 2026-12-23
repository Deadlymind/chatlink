"use client";
import { CircleAlert, FolderOpen, Plus, Search } from "lucide-react";
import type { ReactNode } from "react";
import { plural, t } from "@/i18n";
import { type Field, mostRows, type Row } from "@/lib/rows";
import { Choice, SelectField, Toggle } from "@/parts/fields";
import { MoreButton, useMore } from "@/parts/more";
import { useLocale } from "@/use-locale";
import type { Filter, People } from "./people";
import { type Cells, Person } from "./person";
import type { BulkTools } from "./work";
import "@/parts/chats.css";

export type ListProps = {
  tools: BulkTools;
  people: People;
  onOpen: () => void;
  onPickPhone: (column: number) => void;
  onWrite: (row: Row, cells: Cells, label: string) => void;
  onRemove: (row: Row) => void;
  onAdd: () => void;
  /** A list with nobody on it. */
  onEmpty: () => void;
  onExample: () => void;
};

/** The list, as a list of chats. */
export function PeopleList({ tools, people, onOpen, onPickPhone, onWrite, onRemove, onAdd, onEmpty, onExample }: ListProps) {
  useLocale();
  const { bulk, table, mapping, example, rows, read } = tools;
  const more = useMore();
  const shown = people.list.slice(0, more.limit);
  const working = rows?.filter(({ url }) => url).length ?? 0;
  const total = Math.min(table.rows.length, mostRows);
  const cell = (row: Row, field: Field) => (mapping[field] === undefined ? "" : (table.rows[row.at]?.[mapping[field]] ?? ""));

  let body: ReactNode;
  if (mapping.phone === undefined && table.rows.length) {
    body = (
      <div className="list-ask">
        <SelectField
          label="Which column has the phone numbers?"
          value=""
          options={[{ value: "", label: "Choose a column" }, ...table.head.map((name, at) => ({ value: String(at), label: `${name}: ${table.rows[0][at] || "…"}`, own: true }))]}
          onPick={(value) => value && onPickPhone(Number(value))}
        />
      </div>
    );
  } else if (!table.rows.length) {
    body = (
      <div className="list-ask">
        <p>There is nobody on this list yet.</p>
        <button type="button" className="btn paper" onClick={onAdd}>
          Add a row
        </button>
        <button type="button" className="link-btn" onClick={onExample}>
          Show the example again
        </button>
      </div>
    );
  } else if (!rows) {
    body = (
      <div className="list-ask" role="status">
        <p data-user-content="">{t("Reading the numbers: {done} of {count}", { done: read, count: total })}</p>
        <progress value={read} max={total} aria-label={t("Reading the numbers")} />
      </div>
    );
  } else {
    const filters: readonly { value: Filter; label: string }[] = [
      { value: "all", label: t("All: {count}", { count: people.counts.all }) },
      { value: "fault", label: t("Faulty: {count}", { count: people.counts.fault }) },
      { value: "check", label: t("To check: {count}", { count: people.counts.check }) },
      { value: "fine", label: t("Fine: {count}", { count: people.counts.fine }) },
    ];
    body = (
      <>
        <div className="list-tools">
          <Choice label="Show" value={people.filter} options={filters} onPick={people.pick} />
          <Toggle label="Faults first" on={people.worst} onChange={people.sort} />
          {people.counts.all > 12 ? (
            <div className="find">
              <Search size={20} aria-hidden="true" />
              <input data-search-field="" type="search" autoComplete="off" value={people.query} aria-label="Search the list" placeholder="Name, number or words" onChange={(event) => people.search(event.target.value)} />
            </div>
          ) : null}
        </div>
        {shown.length ? (
          <ol className={more.whole ? "chats whole" : "chats"} aria-label={t("The list")}>
            {shown.map((row) => (
              <Person
                key={row.at}
                row={row}
                open={people.open?.at === row.at}
                own={cell(row, "message")}
                named={cell(row, "country").trim() !== ""}
                onToggle={() => people.toggle(row.at)}
                onWrite={(cells, label) => onWrite(row, cells, label)}
                onRemove={() => onRemove(row)}
              />
            ))}
          </ol>
        ) : (
          <p role="status" className="list-ask">
            No row matches.
          </p>
        )}
        <div className="list-foot">
          <MoreButton more={more} count={people.list.length} />
          <button type="button" className="link-btn" onClick={onAdd}>
            <Plus size={20} strokeWidth={2.5} aria-hidden="true" />
            <span>Add a row</span>
          </button>
          <button type="button" className="link-btn" onClick={example ? onEmpty : onExample}>
            {example ? "Start with an empty list" : "Show the example again"}
          </button>
        </div>
      </>
    );
  }

  return (
    <div className="stage list-stage">
      <header className="list-head">
        <div>
          <h2 data-user-content="">{example ? t("Today's orders, as an example") : bulk.file || t("Your list")}</h2>
          <p data-user-content="" role="status">
            {rows && mapping.phone !== undefined ? plural(total, "{working} of {count} row has a link.", "{working} of {count} rows have a link.", { working }) : null}
          </p>
        </div>
        <button type="button" className="btn paper" onClick={onOpen}>
          <FolderOpen size={20} strokeWidth={2.25} aria-hidden="true" />
          <span>Open a list</span>
        </button>
      </header>
      {bulk.left && !example ? (
        <p className="list-note" data-user-content="">
          <CircleAlert size={20} strokeWidth={2.25} aria-hidden="true" />
          <span>{plural(bulk.left, "{count} more row did not fit. This page takes {most} at a time, so split the file.", "{count} more rows did not fit. This page takes {most} at a time, so split the file.", { most: mostRows })}</span>
        </p>
      ) : null}
      {bulk.quote && !example ? (
        <p className="list-note" data-user-content="">
          <CircleAlert size={20} strokeWidth={2.25} aria-hidden="true" />
          <span>{t("A quotation mark in line {line} is never closed. Everything after it has ended up in one cell.", { line: bulk.quote })}</span>
        </p>
      ) : null}
      {body}
    </div>
  );
}
