"use client";
import { useEffect, useRef } from "react";
import { t } from "@/i18n";
import { toast } from "@/kit";
import { savedLinks } from "@/lib/links";
import { templateOf } from "@/lib/templates";
import { useWork, workOf } from "@/link/work";

/**
 * Addresses such as /?edit=ID and /?template=ID open a saved link or an opening line. They count once: a
 * reload must not put the old words over what has been written since.
 */
export function useStart(): void {
  const { change, draft } = useWork();
  const done = useRef(false);
  useEffect(() => {
    if (!draft.ready || done.current) return;
    done.current = true;
    const address = new URL(location.href);
    const [edit, template] = [address.searchParams.get("edit"), address.searchParams.get("template")];
    if (!edit && !template) return;
    address.searchParams.delete("edit");
    address.searchParams.delete("template");
    history.replaceState(history.state, "", address);
    const link = edit ? savedLinks().find(({ id }) => id === edit) : undefined;
    if (link) change("keep", workOf(link));
    else if (edit) toast(t("This link is no longer in My links."), { id: "edit" });
    else if (templateOf(template)) change("words", { words: { text: "", template: template ?? undefined }, editing: null });
  }, [draft.ready, change]);
}
