"use client";
import { ChevronDown, CircleAlert, Copy, Download, ExternalLink, Trash2 } from "lucide-react";
import type { KeyboardEvent } from "react";
import { t } from "@/i18n";
import { copy, fileName } from "@/kit";
import { useWork } from "@/link/work";
import type { CountryCode } from "@/lib/countries";
import { bringsCode } from "@/lib/digits";
import { plainWords } from "@/lib/format";
import { initials } from "@/lib/html";
import { type Field, type Row, stateOf, type Trouble } from "@/lib/rows";
import { CodeArt, useDrawing } from "@/parts/code";
import { AreaField, TextField } from "@/parts/fields";
import { NumberField } from "@/parts/number";
import { codePng, saveFile } from "@/tools/export";
import { useLocale } from "@/use-locale";

export type Cells = Partial<Record<Field, string>>;
const say = ({ text, values }: Trouble): string => t(text, values);
const titleOf = (row: Row): string => row.name || row.phone.international || row.input || t("Row {row}", { row: row.at + 1 });

/** The arrows walk from row to row, so that nobody has to press Tab a hundred times. */
function walk(event: KeyboardEvent<HTMLButtonElement>): void {
  const heads = [...(event.currentTarget.closest("ol")?.querySelectorAll<HTMLElement>(".person-head") ?? [])];
  const at = heads.indexOf(event.currentTarget);
  const next = { ArrowDown: at + 1, ArrowUp: at - 1, Home: 0, End: heads.length - 1 }[event.key];
  if (next === undefined || !heads[next]) return;
  event.preventDefault();
  heads[next].focus();
}

type PersonProps = {
  row: Row;
  open: boolean;
  /** The words that stand in the row itself, before anything is put into their gaps. */
  own: string;
  /** Its number was read for a country that the row names. */
  named: boolean;
  onToggle: () => void;
  onWrite: (cells: Cells, label: string) => void;
  onRemove: () => void;
};

/** One row of the list, as a chat in a list of chats. It unfolds in place. */
export function Person({ row, open, ...rest }: PersonProps) {
  useLocale();
  const state = stateOf(row);
  const title = titleOf(row);
  const trouble = row.fault ?? row.doubts[0];
  const id = `row-${row.at}`;
  return (
    <li className="person" data-state={state}>
      <div className="person-line">
        <button id={`${id}-head`} type="button" className="person-head" aria-expanded={open} aria-controls={open ? id : undefined} onClick={rest.onToggle} onKeyDown={walk}>
          <span className="face" aria-hidden="true" translate="no">
            {row.name ? initials(row.name) : row.at + 1}
          </span>
          <span id={`${id}-name`} className="person-name" dir="auto" data-user-content="">
            {title}
          </span>
          {row.name ? (
            <span className="person-number" dir="ltr" data-user-content="">
              {row.url ? row.phone.international : row.input}
            </span>
          ) : null}
          <span className="person-words" dir="auto" data-user-content="">
            {trouble ? <CircleAlert size={18} strokeWidth={2.5} aria-hidden="true" /> : null}
            <span>{trouble ? say(trouble) : plainWords(row.message).replace(/\n+/g, " ") || t("No words. The chat opens empty.")}</span>
          </span>
          <ChevronDown className="person-more" size={20} strokeWidth={2.5} aria-hidden="true" />
        </button>
        {row.url ? (
          <button type="button" className="icon-btn" aria-label={t("Copy the link of {label}", { label: title })} title={t("Copy link")} onClick={() => void copy(row.url, t("Link copied"))}>
            <Copy size={20} strokeWidth={2.25} aria-hidden="true" />
          </button>
        ) : null}
      </div>
      {open ? <Editor id={id} row={row} {...rest} /> : null}
    </li>
  );
}

function Editor({ id, row, own, named, onWrite, onRemove }: Omit<PersonProps, "open" | "onToggle"> & { id: string }) {
  const { work } = useWork();
  const drawing = useDrawing(row.url, work.look);
  const { phone } = row;
  const state = !row.input ? "example" : row.url ? "ready" : "unfinished";
  // The number has its own word below its field; here stands everything else.
  const doubts = row.doubts.filter(({ text }) => text !== phone.message);
  const write = (text: string, country: CountryCode) => {
    // A number for one country only makes sense together with that country.
    onWrite({ phone: text, ...(bringsCode(text) || country === row.country ? {} : { country }) }, "number");
  };
  const png = () => {
    if (drawing) void codePng(drawing, 1024).then((file) => saveFile(file, fileName(row.name, "png", `whatsapp-${phone.digits}`)));
  };
  return (
    <div id={id} className="person-open" role="group" aria-labelledby={`${id}-name`}>
      <div className="person-fields">
        <div className="bubble them number-bubble small">
          <NumberField id={`${id}-number`} view={{ country: named || !bringsCode(row.input) ? row.country : (phone.region ?? row.country), phone, state }} value={row.input} home={row.country} onWrite={write} onChoose={(country) => onWrite({ country }, "country")} />
        </div>
        {doubts.length ? (
          <ul className="person-doubts">
            {doubts.map((doubt) => (
              <li key={say(doubt)}>
                <CircleAlert size={20} strokeWidth={2.25} aria-hidden="true" />
                <span data-user-content="">{say(doubt)}</span>
              </li>
            ))}
          </ul>
        ) : null}
        <TextField label="Name" dir="auto" value={row.name} onText={(name) => onWrite({ name }, "name")} />
        <AreaField label="Words only for this row" dir="auto" rows={2} translate="no" value={own} placeholder={own ? undefined : row.message} hint="Left empty, it gets the words for everybody." onText={(message) => onWrite({ message }, "message")} />
      </div>
      <div className="person-out">
        {drawing && row.url ? (
          <div className="code">
            <CodeArt drawing={drawing} label="QR code for the WhatsApp link" />
          </div>
        ) : (
          <p className="hint">{row.url ? "This link is too long for a QR code. Shorten the message." : "As soon as the number is right, its link and its code stand here."}</p>
        )}
        {row.url ? (
          <>
            {drawing ? (
              <button type="button" className="btn small paper" onClick={png}>
                <Download size={18} strokeWidth={2.5} aria-hidden="true" />
                <span>Download PNG</span>
              </button>
            ) : null}
            <a className="btn small paper" href={row.url} target="_blank" rel="noopener noreferrer">
              <ExternalLink size={18} strokeWidth={2.5} aria-hidden="true" />
              <span>Open chat</span>
            </a>
          </>
        ) : null}
        <button type="button" className="link-btn" onClick={onRemove}>
          <Trash2 size={18} strokeWidth={2.25} aria-hidden="true" />
          <span>Remove this row</span>
        </button>
      </div>
    </div>
  );
}
