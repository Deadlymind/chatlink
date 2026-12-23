"use client";
import { useEffect, useState } from "react";
import { plural, t } from "@/i18n";
import { asideOf, earlyOf, readKey, removeKeys, toast, writeKeys } from "@/kit";
import { classicPart } from "@/link/seeds";
import { useWork } from "@/link/work";
import { classicPlaces, forgetCountry, putBack, rememberCountry, removeLinks, savedLinks, useSavedLinks } from "@/lib/links";
import { useLocale } from "@/use-locale";

/** Drafts beside the shared work. Open in two tabs, the version of the other one is kept too. */
const names = ["bulk", "read"] as const;
const places = names.flatMap((name) => [name, asideOf(name), earlyOf(name)]);
/** What the classic design has stored. Nothing else in this design writes there: only this button says that it clears everything. */
const classicKeys: readonly string[] = [...classicPlaces, ...Object.values(classicPart)];
type Entry = readonly [key: string, value: unknown];
type Kept = { drafts: readonly Entry[]; classic: readonly Entry[] };
const nothingKept: Kept = { drafts: [], classic: [] };

async function lookUp(): Promise<Kept> {
  const drafts = await Promise.all(places.map(async (place) => [place, await readKey(place)] as const)).catch(() => []);
  return {
    drafts: drafts.filter(([, value]) => value !== undefined && value !== null),
    classic: classicKeys.map((key) => [key, localStorage.getItem(key)] as const).filter(([, text]) => text !== null),
  };
}

/** Shows what this browser has kept, and throws it away. */
export function ClearWork() {
  useLocale();
  const { draft, clear, bring } = useWork();
  const links = useSavedLinks();
  const [kept, setKept] = useState<Kept | null>(null);
  useEffect(() => {
    let active = true;
    void lookUp()
      .catch(() => nothingKept)
      .then((found) => {
        if (active) setKept(found);
      });
    return () => {
      active = false;
    };
  }, []);
  const known = kept !== null && draft.ready;
  const has = (name: string) => !!kept?.drafts.some(([place]) => place === name || place.startsWith(`${name}~`));
  const nothing = known && draft.savedAt === null && !draft.pending && !links.length && !kept.drafts.length && !kept.classic.length;

  const clearAll = async () => {
    const before = kept ?? nothingKept;
    const work = clear();
    const removed = removeLinks(new Set(savedLinks().map(({ id }) => id)));
    const country = forgetCountry();
    for (const [key] of before.classic) localStorage.removeItem(key);
    await removeKeys(places).catch(() => undefined);
    setKept(nothingKept);
    toast.success(t("Cleared your saved work"), {
      id: "cleared",
      action: {
        label: t("Undo"),
        onClick: () => {
          if (work) bring(work);
          putBack(removed);
          if (country) rememberCountry(country);
          for (const [key, text] of before.classic) localStorage.setItem(key, String(text));
          void writeKeys(before.drafts).then(
            () => setKept(before),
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
          {kept.classic.length ? <li>{t("What you have saved in the classic design")}</li> : null}
        </ul>
      ) : null}
      <button type="button" className="btn paper" disabled={!known || nothing} onClick={() => void clearAll()}>
        Clear saved work
      </button>
    </>
  );
}
