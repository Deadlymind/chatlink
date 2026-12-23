"use client";
import { Check, ChevronDown, Copy, CopyPlus, Download, ExternalLink, Folder, FolderInput, Pencil, Trash2 } from "lucide-react";
import { type FormEvent, useState } from "react";
import { plural, t } from "@/i18n";
import { fileName } from "@/kit";
import { copyLink, useWork } from "@/link/work";
import { plainWords } from "@/lib/format";
import { initials } from "@/lib/html";
import { type SavedLink, saveLink } from "@/lib/links";
import { CodeArt, useDrawing } from "@/parts/code";
import { ChatText } from "@/parts/marks";
import { Pop } from "@/parts/pop";
import { useLocale } from "@/use-locale";
import { codePng, codeSvg, nameOf, saveFile, textFile } from "./export";

/** A field that only writes when one is done with it: half a name of a folder is no folder. */
function Settled({ id, label, value, list, onDone }: { id: string; label: string; value: string; list?: string; onDone: (text: string) => void }) {
  const [typing, setTyping] = useState<string | null>(null);
  const done = () => {
    if (typing !== null && typing.trim() !== value) onDone(typing.trim());
    setTyping(null);
  };
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <input
        id={id}
        type="text"
        dir="auto"
        autoComplete="off"
        maxLength={200}
        list={list}
        value={typing ?? value}
        onChange={(event) => setTyping(event.target.value)}
        onBlur={done}
        onKeyDown={(event) => {
          if (event.key === "Enter") done();
        }}
      />
    </div>
  );
}

type KeptProps = {
  link: SavedLink;
  number: string;
  folders: readonly string[];
  chosen: boolean;
  onChoose: (chosen: boolean) => void;
  open: boolean;
  onToggle: () => void;
  onEdit: () => void;
  onTwin: () => void;
  onRemove: () => void;
};

/** One saved link, as a chat in a list of chats. Its face is a box to tick, and it unfolds in place. */
export function Kept({ chosen, onChoose, open, onToggle, ...rest }: KeptProps) {
  useLocale();
  const { link, number } = rest;
  const title = link.label || number;
  const id = `link-${link.id}`;
  return (
    <li className="person">
      <div className="person-line">
        <label className="face-box">
          <input type="checkbox" checked={chosen} aria-label={t("Choose {label}", { label: title })} onChange={(event) => onChoose(event.target.checked)} />
          <span className="face" aria-hidden="true" translate="no">
            {chosen ? <Check size={24} strokeWidth={3} /> : link.label ? initials(link.label) : "?"}
          </span>
        </label>
        <button id={`${id}-head`} type="button" className="person-head faceless" aria-expanded={open} aria-controls={open ? id : undefined} onClick={onToggle}>
          <span id={`${id}-name`} className="person-name" dir={link.label ? "auto" : undefined} data-user-content="">
            {link.label || <bdi dir="ltr">{number}</bdi>}
          </span>
          <span className="person-number" data-user-content="">
            {link.folder ? (
              <span className="in-folder">
                <Folder size={15} strokeWidth={2.5} aria-hidden="true" /> <bdi>{link.folder}</bdi>
              </span>
            ) : null}{" "}
            {link.label ? <bdi dir="ltr">{number}</bdi> : null}
          </span>
          <span className="person-words" dir="auto" data-user-content="">
            <span>{plainWords(link.message).replace(/\n+/g, " ") || t("No words. The chat opens empty.")}</span>
          </span>
          <ChevronDown className="person-more" size={20} strokeWidth={2.5} aria-hidden="true" />
        </button>
        <button type="button" className="icon-btn" aria-label={t("Copy the link of {label}", { label: title })} title={t("Copy link")} onClick={() => copyLink(link.url, link.message)}>
          <Copy size={20} strokeWidth={2.25} aria-hidden="true" />
        </button>
      </div>
      {open ? <Details id={id} {...rest} /> : null}
    </li>
  );
}

function Details({ id, link, folders, onEdit, onTwin, onRemove }: Omit<KeptProps, "chosen" | "onChoose" | "open" | "onToggle"> & { id: string }) {
  const language = useLocale();
  const { work } = useWork();
  const drawing = useDrawing(link.url, work.look);
  const name = nameOf(link.label, link.digits);
  const alter = (patch: Partial<SavedLink>) => {
    const { label, folder, country, phoneInput, digits, message, url } = { ...link, ...patch };
    saveLink({ label, folder, country, phoneInput, digits, message, url }, link.id);
  };
  const png = () => {
    if (drawing) void codePng(drawing, 1024).then((file) => saveFile(file, fileName(name, "png")));
  };
  return (
    <div id={id} className="person-open" role="group" aria-labelledby={`${id}-name`}>
      <div className="person-fields">
        <div className="bubble you kept-words">
          <div className="chat-text" data-user-content="">
            {link.message ? <ChatText message={link.message} /> : <p>{t("No words. The chat opens empty.")}</p>}
          </div>
        </div>
        <div className="kept-fields">
          <Settled id={`${id}-label`} label="Name" value={link.label} onDone={(label) => alter({ label })} />
          <Settled id={`${id}-folder`} label="Folder" value={link.folder ?? ""} list={`${id}-folders`} onDone={(folder) => alter({ folder })} />
          <datalist id={`${id}-folders`}>
            {folders.map((folder) => (
              <option key={folder} value={folder} />
            ))}
          </datalist>
        </div>
        <div className="kept-actions">
          <button type="button" className="btn small paper" onClick={onEdit}>
            <Pencil size={18} strokeWidth={2.5} aria-hidden="true" />
            <span>Change number or words</span>
          </button>
          <button type="button" className="link-btn" onClick={onTwin}>
            <CopyPlus size={18} strokeWidth={2.25} aria-hidden="true" />
            <span>Duplicate</span>
          </button>
          <button type="button" className="link-btn" onClick={onRemove}>
            <Trash2 size={18} strokeWidth={2.25} aria-hidden="true" />
            <span>Delete</span>
          </button>
        </div>
        <p className="hint" data-user-content="">
          {link.updatedAt ? t("Last changed on {date}", { date: new Intl.DateTimeFormat(language, { dateStyle: "long" }).format(link.updatedAt) }) : null}
        </p>
      </div>
      <div className="person-out">
        {drawing ? (
          <>
            <div className="code">
              <CodeArt drawing={drawing} label="QR code for the WhatsApp link" />
            </div>
            <button type="button" className="btn small paper" onClick={png}>
              <Download size={18} strokeWidth={2.5} aria-hidden="true" />
              <span>Download PNG</span>
            </button>
            <button type="button" className="btn small paper" onClick={() => saveFile(textFile(codeSvg(drawing), "image/svg+xml"), fileName(name, "svg"))}>
              Download SVG
            </button>
          </>
        ) : (
          <p className="hint">This link is too long for a QR code. Shorten the message.</p>
        )}
        <a className="btn small paper" href={link.url} target="_blank" rel="noopener noreferrer">
          <ExternalLink size={18} strokeWidth={2.5} aria-hidden="true" />
          <span>Open chat</span>
        </a>
      </div>
    </div>
  );
}

/** What can be done with several links at once. */
export function Marked({ count, folders, onMove, onDelete, onNone }: { count: number; folders: readonly string[]; onMove: (folder: string) => void; onDelete: () => void; onNone: () => void }) {
  useLocale();
  const [name, setName] = useState("");
  return (
    <div className="links-marked" role="group" aria-label={t("The chosen links")}>
      <p role="status" data-user-content="">
        {plural(count, "{count} chosen", "{count} chosen")}
      </p>
      <Pop
        label={t("Move to a folder")}
        button={(opener) => (
          <button type="button" className="btn small paper" {...opener}>
            <FolderInput size={18} strokeWidth={2.5} aria-hidden="true" />
            <span>Move to a folder</span>
          </button>
        )}
      >
        {(close) => {
          const go = (folder: string) => {
            close();
            onMove(folder);
          };
          return (
            <form
              className="links-move"
              onSubmit={(event: FormEvent) => {
                event.preventDefault();
                if (name.trim()) go(name);
              }}
            >
              <div className="field">
                <label htmlFor="new-folder">Name of the folder</label>
                <input id="new-folder" type="text" dir="auto" autoComplete="off" maxLength={200} value={name} onChange={(event) => setName(event.target.value)} />
              </div>
              <button type="submit" className="btn go" disabled={!name.trim()}>
                Move them there
              </button>
              {folders.map((folder) => (
                <button key={folder} type="button" className="btn paper" data-user-content="" onClick={() => go(folder)}>
                  {folder}
                </button>
              ))}
              <button type="button" className="link-btn" onClick={() => go("")}>
                Into no folder
              </button>
            </form>
          );
        }}
      </Pop>
      <button type="button" className="btn small paper" onClick={onDelete}>
        <Trash2 size={18} strokeWidth={2.5} aria-hidden="true" />
        <span>Delete</span>
      </button>
      <button type="button" className="link-btn" onClick={onNone}>
        Choose none
      </button>
    </div>
  );
}
