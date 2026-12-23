"use client";
import { Copy, CopyPlus, ExternalLink, Pencil, Trash2 } from "lucide-react";
import Link from "next/link";
import { t } from "@/i18n";
import { toast, useCommands } from "@/kit";
import { duplicateLink, foldersOf, linksKept, putBack, removeLinks, restoreLink, type SavedLink, saveLink, useSavedLinks } from "@/lib/links";
import { plainWords } from "@/lib/format";
import { once } from "@/lib/once";
import { useLocale } from "@/use-locale";
import { copyLink, isReal, type LinkView, useWork, workOf } from "./work";
import "./keep.css";

const full = () => toast.error(t("My links is full (500 links). Delete some links first."));
/** Says that something is in My links now. When the browser has refused to store it, it says that instead. */
export const sayKept = (text: string, options: Parameters<typeof toast.success>[1] = {}): void => {
  const at = { id: "kept", ...options };
  if (linksKept()) toast.success(text, at);
  else toast.error(t("This browser does not keep it: its storage is full or switched off. Download the list on My links before you close this page."), { ...at, description: undefined });
};

/** Gives the link a name and keeps it on this device. */
export function KeepLink({ view }: { view: LinkView }) {
  useLocale();
  const { work, change } = useWork();
  const links = useSavedLinks();
  const saved = links.find(({ id }) => id === work.editing);
  const same = !!saved && saved.digits === view.digits && saved.message === view.message && saved.label === work.label.trim() && (saved.folder ?? "") === work.folder.trim();
  const keep = (asNew: boolean) => {
    if (!isReal(view) || (asNew && !once("keep as new"))) return;
    const { phone, digits, message, url, typed, country } = view;
    const before = asNew ? undefined : saved;
    // Typed the way one dials abroad from here, it only reads right from here: then it is kept in the form that is right everywhere.
    const own = phone?.country && phone.country !== country ? { country: phone.country, phoneInput: phone.international } : { country, phoneInput: typed };
    const kept = saveLink({ label: work.label.trim(), folder: work.folder.trim(), ...own, digits, message, url }, before?.id);
    if (!kept) {
      full();
      return;
    }
    change("keep", { editing: kept.id });
    if (before) sayKept(t("Link updated"), { action: { label: t("Undo"), onClick: () => restoreLink(before) } });
    else sayKept(t("Link saved on this device"));
  };
  useCommands([{ id: "keep", title: saved ? "Save changes" : "Save link", group: "Link", run: () => keep(false), also: "my links store remember", when: !same }]);
  return (
    <form
      className="keep"
      onSubmit={(event) => {
        event.preventDefault();
        if (!same) keep(false);
      }}
    >
      <div className="field">
        <label htmlFor="link-name">Name</label>
        <input id="link-name" type="text" dir="auto" autoComplete="off" maxLength={80} placeholder={t("Door sticker")} value={work.label} onChange={(event) => change("keep", { label: event.target.value }, "label")} />
      </div>
      <div className="field">
        <label htmlFor="link-folder">Folder</label>
        <input id="link-folder" type="text" dir="auto" autoComplete="off" maxLength={40} list="folders" placeholder={t("None")} value={work.folder} onChange={(event) => change("keep", { folder: event.target.value }, "folder")} />
        <datalist id="folders">
          {foldersOf(links).map((folder) => (
            <option key={folder} value={folder} />
          ))}
        </datalist>
      </div>
      <button type="submit" className="btn paper" aria-disabled={same}>
        {same ? "Saved" : saved ? "Save changes" : "Save link"}
      </button>
      {saved ? (
        <button type="button" className="link-btn" onClick={() => keep(true)}>
          Save as new
        </button>
      ) : null}
    </form>
  );
}

/** What can be done with one saved link, wherever it is listed. */
export function useLinkActions() {
  const { change } = useWork();
  return {
    open: (link: SavedLink) => change("keep", workOf(link)),
    twin: (link: SavedLink) => {
      // Whichever link: the new one pushes the list down, and the second click of a double click meets its neighbour.
      if (!once("twin")) return;
      if (duplicateLink(link.id)) sayKept(t("Link duplicated"));
      else full();
    },
    remove: (link: SavedLink) => {
      const removed = removeLinks(new Set([link.id]));
      toast(t("Link deleted"), { id: "removed", action: { label: t("Undo"), onClick: () => putBack(removed) } });
    },
  };
}

export const linkTitle = (link: SavedLink): string => link.label || `+${link.digits}`;

/** The five links saved last, with everything one does with them in passing. */
export function RecentLinks() {
  useLocale();
  const links = useSavedLinks();
  const actions = useLinkActions();
  if (!links.length) return <p className="hint">Links you save appear here. They&apos;re stored only in this browser.</p>;
  return (
    <div className="recent">
      <ul>
        {links.slice(0, 5).map((link) => (
          <li key={link.id}>
            <div data-user-content="">
              <strong dir="auto">{linkTitle(link)}</strong>
              <span dir="auto">{plainWords(link.message).replace(/\n+/g, " ")}</span>
            </div>
            <button type="button" className="icon-btn" aria-label={t("Edit {label}", { label: linkTitle(link) })} title={t("Edit")} onClick={() => actions.open(link)}>
              <Pencil size={20} strokeWidth={2.25} aria-hidden="true" />
            </button>
            <button type="button" className="icon-btn" aria-label={t("Copy the link of {label}", { label: linkTitle(link) })} title={t("Copy link")} onClick={() => copyLink(link.url, link.message)}>
              <Copy size={20} strokeWidth={2.25} aria-hidden="true" />
            </button>
            <button type="button" className="icon-btn" aria-label={t("Duplicate {label}", { label: linkTitle(link) })} title={t("Duplicate")} onClick={() => actions.twin(link)}>
              <CopyPlus size={20} strokeWidth={2.25} aria-hidden="true" />
            </button>
            <a className="icon-btn" href={link.url} target="_blank" rel="noopener noreferrer" aria-label={t("Open the chat of {label}", { label: linkTitle(link) })} title={t("Open chat")}>
              <ExternalLink size={20} strokeWidth={2.25} aria-hidden="true" />
            </a>
            <button type="button" className="icon-btn" aria-label={t("Delete {label}", { label: linkTitle(link) })} title={t("Delete")} onClick={() => actions.remove(link)}>
              <Trash2 size={20} strokeWidth={2.25} aria-hidden="true" />
            </button>
          </li>
        ))}
      </ul>
      <Link className="link-btn" href="/links/">
        {t("View all ({count})", { count: links.length })}
      </Link>
    </div>
  );
}
