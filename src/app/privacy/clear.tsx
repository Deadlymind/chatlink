"use client";
import { useEffect, useState } from "react";
import { plural, t } from "@/i18n";
import { asideOf, readKey, removeKeys, toast, writeKeys } from "@/kit";
import { useWork } from "@/link/work";
import { forgetCountry, putBack, rememberCountry, removeLinks, savedLinks, useSavedLinks } from "@/lib/links";
import { useLocale } from "@/use-locale";

/** Drafts beside the shared work. Open in two tabs, the version of the other one is kept too. */
const names = ["bulk", "read"] as const;
const places = names.flatMap((name) => [name, asideOf(name)]);
/** What the first version of this app has left behind. */
const oldKeys = ["chatlink:button:v1", "chatlink:card:v1"] as const;
type Drafts = Readonly<Record<string, unknown>>;

/** Shows what this browser has kept, and throws it away. */
export function ClearWork() {
  useLocale();
  const { draft, clear, bring } = useWork();
  const links = useSavedLinks();
  const [drafts, setDrafts] = useState<Drafts | null>(null);
  useEffect(() => {
    let active = true;
    Promise.all(places.map((place) => readKey(place)))
      .catch(() => [])
      .then((found) => {
        if (active) setDrafts(Object.fromEntries(places.flatMap((place, at) => (found[at] ? [[place, found[at]]] : []))));
      });
    return () => {
      active = false;
    };
  }, []);
  const known = drafts !== null && draft.ready;
  const has = (name: string) => !!drafts && (name in drafts || asideOf(name) in drafts);
  const nothing = known && draft.savedAt === null && !draft.pending && !links.length && !names.some(has);

  const clearAll = async () => {
    const work = clear();
    const removed = removeLinks(new Set(savedLinks().map(({ id }) => id)));
    const country = forgetCountry();
    const old = oldKeys.flatMap((key) => {
      const text = localStorage.getItem(key);
      localStorage.removeItem(key);
      return text === null ? [] : [[key, text] as const];
    });
    await removeKeys(places).catch(() => undefined);
    setDrafts({});
    toast.success(t("Cleared your saved work"), {
      id: "cleared",
      action: {
        label: t("Undo"),
        onClick: () => {
          if (work) bring(work);
          putBack(removed);
          if (country) rememberCountry(country);
          for (const [key, text] of old) localStorage.setItem(key, text);
          void writeKeys(Object.entries(drafts ?? {})).then(
            () => setDrafts(drafts),
            () => undefined,
          );
        },
      },
    });
  };
  return (
    <>
      <p role="status" data-user-content="">
        {!known ? t("Looking at what this browser has kept…") : nothing ? t("Right now this browser keeps nothing of yours.") : t("Right now this browser keeps:")}
      </p>
      {known && !nothing ? (
        <ul data-user-content="">
          {draft.savedAt !== null || draft.pending ? <li>{t("The link you are working on")}</li> : null}
          {links.length ? <li>{plural(links.length, "{count} saved link", "{count} saved links")}</li> : null}
          {has("bulk") ? <li>{t("Your list under Bulk")}</li> : null}
          {has("read") ? <li>{t("The link you have pasted under Read a link")}</li> : null}
        </ul>
      ) : null}
      <button type="button" className="btn paper" disabled={!known || nothing} onClick={() => void clearAll()}>
        Clear saved work
      </button>
    </>
  );
}
