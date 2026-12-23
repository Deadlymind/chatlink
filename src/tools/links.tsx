"use client";
import { CircleAlert, Download, FolderOpen, Plus, Search, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { accept, fromFile, Refusal } from "@/bulk/open";
import { plural, t } from "@/i18n";
import { fileName, toast, useCommands, useIntake } from "@/kit";
import { sayKept, useLinkActions } from "@/link/keep";
import { loadPhones, useHomeCountry, useWritten } from "@/link/phones";
import { shopName } from "@/link/seeds";
import { useWork } from "@/link/work";
import { toCsv } from "@/lib/csv";
import { addLinks, foldersOf, linksFrom, linksHead, linksRows, mostLinks, moveBack, moveLinks, onlyNew, type Order, pickLinks, putBack, removeLinks, savedLinks, useSavedLinks } from "@/lib/links";
import { useStored } from "@/lib/storage";
import { CustomerPhone } from "@/parts/customer";
import { SelectField } from "@/parts/fields";
import { MoreButton, useMore } from "@/parts/more";
import { Pop } from "@/parts/pop";
import { Desk } from "@/shell/desk";
import { useLocale } from "@/use-locale";
import { answerTo } from "./answer";
import { AllCodes } from "./codes";
import { saveFile, textFile } from "./export";
import { Kept, Marked } from "./kept";
import "@/parts/chats.css";
import "./links.css";

const orders: readonly { value: Order; label: string }[] = [
  { value: "newest", label: "Newest first" },
  { value: "changed", label: "Last changed first" },
  { value: "name", label: "By name" },
];
/** In the field for folders: a sign that no folder can have as its name, because names are trimmed. */
const everywhere = " ";
const nobody: ReadonlySet<string> = new Set();

export function LinksTool() {
  const language = useLocale();
  const stored = useStored();
  const links = useSavedLinks();
  const home = useHomeCountry();
  const written = useWritten();
  const router = useRouter();
  const { work, change } = useWork();
  const actions = useLinkActions();
  const more = useMore();
  const [query, setQuery] = useState("");
  const [folder, setFolder] = useState(everywhere);
  const [order, setOrder] = useState<Order>("newest");
  const [chosen, setChosen] = useState(nobody);
  /** The link that stands open, and the order the list had then: a new name must not make it jump away. */
  const [open, setOpen] = useState<{ id: string; order: readonly string[] } | null>(null);

  const folders = useMemo(() => foldersOf(links), [links]);
  const place = folder === everywhere || folder === "" || folders.includes(folder) ? folder : everywhere;
  const found = useMemo(() => pickLinks(links, query, place === everywhere ? null : place, order), [links, query, place, order]);
  const list = useMemo(() => {
    if (!open) return found;
    const all = new Map(links.map((link) => [link.id, link]));
    return [...found.filter(({ id }) => !open.order.includes(id)), ...open.order.flatMap((id) => all.get(id) ?? [])];
  }, [found, links, open]);
  const marked = links.filter(({ id }) => chosen.has(id));
  const shown = (open && links.find(({ id }) => id === open.id)) || list[0] || null;
  const some = marked.length ? marked : links;

  const look = (next: () => void) => {
    next();
    setOpen(null);
  };
  const csv = () => toCsv(linksHead, linksRows(some));
  const saveList = () => {
    if (some.length) saveFile(textFile(csv(), "text/csv;charset=utf-8"), fileName(t("Saved links"), "csv"));
  };
  const make = () => {
    // The number stays: a new link is mostly another sentence for the same shop.
    change("keep", { words: { text: "" }, label: "", folder: "", editing: null });
    router.push("/");
  };
  const remove = (ids: ReadonlySet<string>) => {
    const at = list.findIndex(({ id }) => ids.has(id));
    const next = list.slice(at + 1).find(({ id }) => !ids.has(id)) ?? list[at - 1];
    const removed = removeLinks(ids);
    setChosen((now) => new Set([...now].filter((id) => !ids.has(id))));
    setOpen(null);
    // The button that was pressed is gone, so its neighbour takes over the focus.
    requestAnimationFrame(() => (next && document.getElementById(`link-${next.id}-head`))?.focus());
    toast(plural(removed.length, "Deleted {count} link", "Deleted {count} links"), { id: "removed", action: { label: t("Undo"), onClick: () => putBack(removed) } });
  };
  const move = (name: string) => {
    const before = moveLinks(chosen, name);
    setChosen(nobody);
    if (!before.size) return;
    const text = name.trim() ? plural(before.size, "Moved {count} link to {folder}", "Moved {count} links to {folder}", { folder: name.trim() }) : plural(before.size, "Took {count} link out of its folder", "Took {count} links out of their folders");
    toast.success(text, { id: "moved", action: { label: t("Undo"), onClick: () => moveBack(before) } });
  };
  const bring = async (file: File) => {
    try {
      const [{ table }] = await fromFile(file);
      const { analyzePhone } = await loadPhones();
      const { links: read, skipped } = linksFrom(table, home, analyzePhone, language);
      const fresh = onlyNew(read, savedLinks());
      const made = addLinks(fresh);
      const left = [
        skipped && plural(skipped, "{count} row has no number that works.", "{count} rows have no number that works."),
        read.length > fresh.length && plural(read.length - fresh.length, "{count} link was already here.", "{count} links were already here."),
        fresh.length > made.length && plural(fresh.length - made.length, "{count} link found no room: there is place for {most}.", "{count} links found no room: there is place for {most}.", { most: mostLinks }),
      ].filter(Boolean);
      const description = left.length ? left.map((line) => <span key={line as string}>{line} </span>) : undefined;
      if (!made.length) toast(t("There is nothing new in this list."), { id: "brought", description });
      else sayKept(plural(made.length, "Added {count} link", "Added {count} links"), { id: "brought", description, action: { label: t("Undo"), onClick: () => removeLinks(new Set(made.map(({ id }) => id))) } });
    } catch (error) {
      toast.error(error instanceof Refusal ? error.message : t("Could not read this file."), { id: "brought" });
    }
  };
  const intake = useIntake({ accept, dropText: t("Drop a list to add its links"), onFiles: ([file]) => void bring(file) });
  useCommands([
    { id: "new-link", title: "Make a new link", group: "My links", run: make },
    { id: "bring", title: "Add links from a list", group: "My links", keys: "mod+o", run: intake.pick, also: "import csv excel" },
    { id: "list", title: "Download the list", group: "My links", keys: "mod+s", run: saveList, when: links.length > 0, also: "export csv backup" },
  ]);

  const all = found.length > 0 && found.every(({ id }) => chosen.has(id));
  return (
    <Desk
      className="links-desk"
      title="My links"
      lead="Every link you have saved, with its words and its code."
      controls={<p className="hint">They are stored only in this browser. Download the list now and then: opened here again, on any device, it brings them all back.</p>}
      stage={
        <div className="stage list-stage">
          <header className="list-head">
            <div>
              <h2 data-user-content="">{links.length ? plural(links.length, "{count} saved link", "{count} saved links") : t("Saved links")}</h2>
              <p data-user-content="" role="status">
                {found.length < links.length ? plural(links.length, "{shown} of {count} link shown", "{shown} of {count} links shown", { shown: found.length }) : null}
              </p>
            </div>
            <button type="button" className="btn paper" onClick={intake.pick}>
              <FolderOpen size={20} strokeWidth={2.25} aria-hidden="true" />
              <span>Add from a list</span>
            </button>
          </header>
          {links.length >= mostLinks ? (
            <p className="list-note" data-user-content="">
              <CircleAlert size={20} strokeWidth={2.25} aria-hidden="true" />
              <span>{t("All {count} places are taken. New links, also those from the classic design, only fit in when you delete some.", { count: mostLinks })}</span>
            </p>
          ) : null}
          {!links.length ? (
            // Its place is kept from the first picture on, and filled as soon as one knows that nothing is stored.
            <div className={stored ? "list-ask" : "list-ask unknown"}>
              <h3>No saved links yet</h3>
              <p>Make a link, give it a name and save it. Or bring a list with names and numbers: a CSV, Excel or OpenDocument file.</p>
              <Link className="btn go" href="/">
                Make a link
              </Link>
              <Link className="link-btn" href="/bulk/">
                Make many at once
              </Link>
            </div>
          ) : (
            <>
              <div className="list-tools links-tools">
                <div className="find">
                  <Search size={20} aria-hidden="true" />
                  <input data-search-field="" type="search" autoComplete="off" value={query} aria-label="Search saved links" placeholder="Name, number or words" onChange={(event) => look(() => setQuery(event.target.value))} />
                </div>
                {folders.length ? (
                  <SelectField
                    label="Folder"
                    value={place}
                    options={[{ value: everywhere, label: "All folders" }, ...folders.map((name) => ({ value: name, label: name, own: true })), { value: "", label: "In no folder" }]}
                    onPick={(value) => look(() => setFolder(value))}
                  />
                ) : null}
                <SelectField<Order> label="Order" value={order} options={orders} onPick={(value) => look(() => setOrder(value))} />
              </div>
              {marked.length ? <Marked count={marked.length} folders={folders} onMove={move} onDelete={() => remove(chosen)} onNone={() => setChosen(nobody)} /> : null}
              {list.length ? (
                <ol className={more.whole ? "chats whole" : "chats"} aria-label={t("Saved links")}>
                  {list.slice(0, more.limit).map((link) => (
                    <Kept
                      key={link.id}
                      link={link}
                      number={written(link.digits)}
                      folders={folders}
                      chosen={chosen.has(link.id)}
                      onChoose={(on) => setChosen(new Set(on ? [...chosen, link.id] : [...chosen].filter((id) => id !== link.id)))}
                      open={open?.id === link.id}
                      onToggle={() => setOpen(open?.id === link.id ? null : { id: link.id, order: list.map(({ id }) => id) })}
                      onEdit={() => {
                        actions.open(link);
                        router.push("/");
                      }}
                      onTwin={() => actions.twin(link)}
                      onRemove={() => remove(new Set([link.id]))}
                    />
                  ))}
                </ol>
              ) : (
                <div role="status" className="list-ask">
                  <p>No links match your search.</p>
                  <button
                    type="button"
                    className="btn paper"
                    onClick={() => {
                      setQuery("");
                      setFolder(everywhere);
                    }}
                  >
                    Show all links
                  </button>
                </div>
              )}
              <div className="list-foot">
                <MoreButton more={more} count={list.length} />
                {found.length ? (
                  <button type="button" className="link-btn" onClick={() => setChosen(all ? nobody : new Set(found.map(({ id }) => id)))}>
                    {all ? "Choose none" : "Choose all"}
                  </button>
                ) : null}
              </div>
            </>
          )}
        </div>
      }
      main={{ label: "Make a new link", icon: Plus, run: make }}
      more={
        <>
          <button type="button" className="btn paper" onClick={saveList} disabled={!links.length}>
            <Download size={20} strokeWidth={2.25} aria-hidden="true" />
            <span>{marked.length ? "Download the chosen ones" : found.length < links.length ? "Download all links" : "Download the list"}</span>
          </button>
          <AllCodes title={marked.length ? "QR codes of the chosen ones" : undefined} links={some.map((link) => ({ name: link.label, digits: link.digits, url: link.url }))} name={t("QR codes")} list={csv} />
          {links.length ? (
            <Pop
              label={t("Delete all links")}
              button={(opener) => (
                <button type="button" className="link-btn" {...opener}>
                  <Trash2 size={18} strokeWidth={2.25} aria-hidden="true" />
                  <span>Delete all links</span>
                </button>
              )}
            >
              {(close) => (
                <div className="links-clear">
                  <h2 data-user-content="">{plural(links.length, "Delete {count} saved link?", "Delete all {count} saved links?")}</h2>
                  <p>They&apos;re only stored in this browser. Download the list first if you want to keep them.</p>
                  <button
                    type="button"
                    className="btn go"
                    onClick={() => {
                      close();
                      remove(new Set(links.map(({ id }) => id)));
                    }}
                  >
                    Delete all
                  </button>
                  <button type="button" className="link-btn" onClick={close}>
                    Keep them
                  </button>
                </div>
              )}
            </Pop>
          ) : null}
          {intake.field}
        </>
      }
      phone={
        shown ? (
          <CustomerPhone message={shown.message} name={shopName(work)} number={written(shown.digits)} answer={answerTo(false)} />
        ) : (
          <CustomerPhone message={t("Hello, are you open today?")} name={t("Your shop")} number="" answer={answerTo(false)} />
        )
      }
    />
  );
}
