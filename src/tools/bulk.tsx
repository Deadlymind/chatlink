"use client";
import { Download } from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { AsText, Columns } from "@/bulk/columns";
import { templateTable } from "@/bulk/example";
import { linkOf, resultCsv } from "@/bulk/export";
import { PeopleList } from "@/bulk/list";
import { accept, type Found, fromFile, fromText, Refusal } from "@/bulk/open";
import { usePeople } from "@/bulk/people";
import type { Cells } from "@/bulk/person";
import { type Bulk, emptyBulk, useBulk, withCell } from "@/bulk/work";
import { plural, t } from "@/i18n";
import { copy, fileName, isWriting, SendMenu, toast, useCommands, useIntake } from "@/kit";
import { UndoPair } from "@/link/undo";
import { toCsv } from "@/lib/csv";
import { sayKept } from "@/link/keep";
import { addLinks, mostLinks, onlyNew, removeLinks, savedLinks } from "@/lib/links";
import { type Field, mostRows, type Row } from "@/lib/rows";
import { inLanguage, templateOf } from "@/lib/templates";
import { Composer } from "@/parts/composer";
import { CustomerPhone } from "@/parts/customer";
import { SelectField } from "@/parts/fields";
import { Fold } from "@/parts/fold";
import { Desk } from "@/shell/desk";
import { useLocale } from "@/use-locale";
import { AllCodes } from "./codes";
import { saveFile, textFile } from "./export";
import "@/link/fields.css";
import "./bulk.css";

const none: readonly Row[] = [];
const below = ["Nothing is sent until you tap the arrow.", "No words are filled in. The chat opens with an empty field."] as const;

/** `first` is the example as the server has read it. */
export function BulkTool({ first }: { first: Row[] }) {
  useLocale();
  const tools = useBulk(first);
  const { bulk, alter, example, table, words, mapping, country, rows, history } = tools;
  const people = usePeople(rows ?? none);
  const working = useMemo(() => (rows ?? none).filter(({ url }) => url), [rows]);
  const coded = useMemo(() => working.map(({ name, url, phone }) => ({ name, url, digits: phone.digits })), [working]);
  /** All sheets of the workbook that was opened last. */
  const [book, setBook] = useState<{ file: string; sheets: readonly Found[] } | null>(null);

  const show = ({ name, table: next, left, quote }: Found, file: string) => {
    alter({ file, sheet: name, table: next, mapping: null, left, quote });
    people.fresh();
    toast.success(plural(next.rows.length, "Opened {count} row", "Opened {count} rows"), { id: "list", action: { label: t("Undo"), onClick: history.undo } });
  };
  const open = async (file: File) => {
    try {
      const sheets = await fromFile(file);
      setBook({ file: file.name, sheets });
      show(sheets[0], file.name);
    } catch (error) {
      toast.error(error instanceof Refusal ? error.message : t("Could not read this file."), { id: "list" });
    }
  };
  const intake = useIntake({ accept, dropText: t("Drop your list to open it"), onFiles: ([file]) => void open(file) });

  // Rows copied out of a spreadsheet, pasted anywhere on the page.
  const paste = useRef<(text: string) => void>(() => undefined);
  useEffect(() => {
    paste.current = (text) => {
      const found = fromText(text);
      if (found.table.rows.length) show(found, "");
    };
  });
  useEffect(() => {
    const take = (event: ClipboardEvent) => {
      const text = event.clipboardData?.getData("text/plain") ?? "";
      if (event.defaultPrevented || isWriting(event.target) || event.clipboardData?.files.length || !text.trim()) return;
      event.preventDefault();
      paste.current(text);
    };
    document.addEventListener("paste", take);
    return () => document.removeEventListener("paste", take);
  }, []);

  const write = (row: Row, cells: Cells, label: string) => {
    people.hold(row.at);
    alter((now) => {
      let next: Pick<Bulk, "table" | "mapping"> = { table: now.table, mapping: now.mapping };
      for (const [field, value] of Object.entries(cells) as [Field, string][]) next = withCell(next.table ?? table, next.mapping ?? mapping, row.at, field, value);
      return next;
    }, `${label} ${row.at}`);
  };
  const focusOn = (selector: string) =>
    requestAnimationFrame(() => {
      const target = document.querySelector<HTMLElement>(selector);
      target?.scrollIntoView({ block: "nearest" });
      target?.focus({ preventScroll: true });
    });
  /** An empty row at the end; it opens at the top, where one sees it. */
  const canAdd = mapping.phone !== undefined || !table.rows.length;
  const add = () => {
    const at = table.rows.length;
    if (at >= mostRows) {
      toast(t("This list is full with {most} rows.", { most: mostRows }), { id: "full" });
      return;
    }
    const head = mapping.phone === undefined ? ["name", "phone"] : table.head;
    people.welcome(at);
    alter({ table: { head, rows: [...table.rows, head.map(() => "")] }, mapping: mapping.phone === undefined ? null : mapping });
    focusOn(`#row-${at}-number`);
  };
  const empty = () => {
    alter({ ...emptyBulk, country: bulk.country, table: { head: ["name", "phone"], rows: [["", ""]] }, words: "" });
    people.fresh();
    people.begin();
    focusOn("#row-0-number");
  };
  const remove = (row: Row) => {
    const place = people.list.findIndex(({ at }) => at === row.at);
    const next = people.list[place + 1] ?? people.list[place - 1];
    people.close();
    alter((now) => {
      const { head, rows: before } = now.table ?? table;
      return { table: { head, rows: before.filter((_, at) => at !== row.at) }, mapping: now.mapping ?? mapping };
    });
    toast(t("Removed the row"), { id: "removed", action: { label: t("Undo"), onClick: history.undo } });
    // Its neighbour takes over the focus. Every row behind it has moved up by one.
    focusOn(next ? `#row-${next.at > row.at ? next.at - 1 : next.at}-head` : ".list-ask button");
  };
  const again = () => {
    alter({ ...emptyBulk, country: bulk.country });
    people.fresh();
  };

  const base = bulk.file.replace(/\.[a-z0-9]+$/i, "").trim();
  const listName = base ? t("{name} with links", { name: base }) : t("List with links");
  const csv = () => resultCsv(rows ?? none, table, mapping);
  const listFile = () => new File([textFile(csv(), "text/csv;charset=utf-8")], fileName(listName, "csv"), { type: "text/csv" });
  const saveList = () => {
    if (!rows?.length) return;
    const file = listFile();
    saveFile(file, file.name);
  };
  const copyAll = () => {
    if (working.length) void copy(working.map(({ url }) => url).join("\n"), plural(working.length, "Copied {count} link", "Copied {count} links"));
  };
  const keep = () => {
    if (example) {
      toast(t("This is only the example. Open your own list first."), { id: "example" });
      return;
    }
    // A second click, or the same list a day later, brings nobody twice.
    const fresh = onlyNew(working.map((row) => linkOf(row, base)), savedLinks());
    const here = working.length - fresh.length;
    const more = <Link href="/links/">{t("Go to My links")}</Link>;
    if (!fresh.length) {
      toast(t("All of them are in My links already."), { id: "kept", more });
      return;
    }
    const made = addLinks(fresh);
    if (!made.length) {
      toast.error(t("My links is full (500 links). Delete some links first."), { id: "kept", more });
      return;
    }
    const text = made.length < fresh.length ? t("Saved {saved} of {count} links. My links holds {most} at most.", { saved: made.length, count: fresh.length, most: mostLinks }) : plural(made.length, "Saved {count} link", "Saved {count} links");
    sayKept(text, {
      description: here ? plural(here, "{count} link was already here.", "{count} links were already here.") : undefined,
      action: { label: t("Undo"), onClick: () => removeLinks(new Set(made.map(({ id }) => id))) },
      more,
    });
  };
  const saveTemplate = () => {
    const { head, rows: lines } = templateTable();
    saveFile(textFile(toCsv(head, lines), "text/csv;charset=utf-8"), fileName(t("List to fill in"), "csv"));
  };
  useCommands([
    { id: "open", title: "Open a list", group: "List", keys: "mod+o", run: intake.pick, also: "csv excel import file" },
    { id: "add-row", title: "Add a row", group: "List", run: add, when: canAdd },
    { id: "template", title: "Download a template", group: "List", run: saveTemplate },
    { id: "list", title: "Download the list", group: "Result", keys: "mod+s", run: saveList, when: !!rows?.length, also: "csv export" },
    { id: "copy-all", title: "Copy all links", group: "Result", keys: "mod+enter", run: copyAll, when: !!working.length },
    { id: "keep-all", title: "Save all to My links", group: "Result", run: keep, when: !!working.length },
  ]);

  const shown = people.open?.url ? people.open : (working[0] ?? null);
  const columns = table.head.filter((_, at) => ![mapping.phone, mapping.country, mapping.message, mapping.folder].includes(at));
  const own = mapping.message === undefined ? 0 : table.rows.filter((row) => row[mapping.message as number]?.trim()).length;

  return (
    <Desk
      className="bulk-desk"
      title="Many links at once"
      lead="A list of people goes in. Everybody gets a link of their own, with their name in the words."
      tools={<UndoPair undo={history.undo} redo={history.redo} back={history.canUndo} forth={history.canRedo} />}
      controls={
        <>
          <div className="bulk-words link-fields">
            <div className="bubble you words-bubble">
              <Composer id="list-words" label="Words for everybody" message={words} onMessage={(text, label) => alter({ words: text }, label && `words ${label}`)} inserts={columns.slice(0, 12).map((name) => `{${name}}`)} onTemplate={(id) => alter({ words: inLanguage(templateOf(id)?.body ?? "") })} />
            </div>
            {own ? (
              <p className="hint" data-user-content="">
                {plural(own, "{count} row has words of its own and keeps them.", "{count} rows have words of their own and keep them.")}
              </p>
            ) : null}
          </div>
          <div className="bulk-more">
            <div className="folds">
              <Fold title="Columns">
                {book && book.file === bulk.file && book.sheets.length > 1 ? (
                  <SelectField
                    label="Sheet"
                    value={bulk.sheet}
                    options={book.sheets.map(({ name }) => ({ value: name, label: name, own: true }))}
                    onPick={(name) => {
                      const sheet = book.sheets.find((one) => one.name === name);
                      if (sheet) show(sheet, bulk.file);
                    }}
                  />
                ) : null}
                <Columns table={table} mapping={mapping} country={country} onMap={(next) => alter({ mapping: next })} onCountry={(next) => alter({ country: next })} />
              </Fold>
              <Fold title="The list as text">
                <AsText
                  table={table}
                  onTable={({ table: next, left, quote }) => {
                    alter({ table: next, mapping: null, left, quote }, "text");
                    people.close();
                  }}
                />
              </Fold>
            </div>
            <div className="bulk-start">
              <button type="button" className="link-btn" onClick={saveTemplate}>
                Download a template
              </button>
              <p className="hint">CSV, Excel and OpenDocument files up to 5 MB, or rows copied from a spreadsheet and pasted here.</p>
            </div>
          </div>
        </>
      }
      stage={<PeopleList tools={tools} people={people} onOpen={intake.pick} onPickPhone={(at) => alter({ mapping: { ...mapping, phone: at } })} onWrite={write} onRemove={remove} onAdd={add} onEmpty={empty} onExample={again} />}
      main={{ label: "Download the list", icon: Download, run: saveList, disabled: !rows?.length }}
      more={
        <>
          <button type="button" className="btn paper" onClick={copyAll} disabled={!working.length}>
            Copy all links
          </button>
          <button type="button" className="btn paper" onClick={keep} disabled={!working.length}>
            Save all to My links
          </button>
          <AllCodes links={coded} name={base ? t("{name} QR codes", { name: base }) : t("QR codes")} list={csv} />
          {rows?.length ? <SendMenu like={{ name: "list.csv", type: "text/csv" }} make={() => Promise.resolve([listFile()])} className="link-btn" /> : null}
          {intake.field}
        </>
      }
      phone={<CustomerPhone message={shown?.message ?? ""} name={shown?.name ?? ""} number={shown?.phone.international ?? ""} answer={example ? "I smell it already. See you in ten minutes." : "Thanks for the message."} below={below} />}
      phoneTitle="How the chat opens"
    />
  );
}
