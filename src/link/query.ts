"use client";
import { useEffect, useRef } from "react";
import { t } from "@/i18n";
import { toast } from "@/kit";
import { savedLinks } from "@/lib/links";
import { templateOf } from "@/lib/templates";
import { useWork, workOf } from "./work";

/**
 * What an address asks for, such as /print/?piece=tent. It counts once, after the stored work is there, and
 * then leaves the address: a reload must not put it over what has been done since.
 */
export function useAsked<T extends string>(names: readonly T[], answer: (asked: Partial<Record<T, string>>) => void): void {
  const { draft } = useWork();
  const done = useRef(false);
  const give = useRef(answer);
  useEffect(() => {
    give.current = answer;
  });
  const asked = names.join(" ");
  useEffect(() => {
    if (!draft.ready || done.current) return;
    done.current = true;
    const address = new URL(location.href);
    const found: Partial<Record<T, string>> = {};
    for (const name of asked.split(" ") as T[]) {
      const value = address.searchParams.get(name);
      if (value) found[name] = value;
      address.searchParams.delete(name);
    }
    if (!Object.keys(found).length) return;
    history.replaceState(history.state, "", address);
    give.current(found);
  }, [draft.ready, asked]);
}

/** /?edit=ID opens a saved link, /?template=ID an opening line. Such addresses exist since the first version. */
export function useStart(): void {
  const { change } = useWork();
  useAsked(["edit", "template"], ({ edit, template }) => {
    const link = edit ? savedLinks().find(({ id }) => id === edit) : undefined;
    if (link) change("keep", workOf(link));
    else if (edit) toast(t("This link is no longer in My links."), { id: "edit" });
    else if (templateOf(template)) change("words", { words: { text: "", template }, editing: null });
  });
}
