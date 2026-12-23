"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { plural, t } from "@/i18n";
import { fileName, toast, useCommands } from "@/kit";
import { useWork } from "@/link/work";
import { once } from "@/lib/once";
import { Choice } from "@/parts/fields";
import { useLocale } from "@/use-locale";
import { type CodeKind, type Coded, codesZip } from "./archive";
import { saveFile } from "./export";
import "./codes.css";

const kinds: readonly { value: CodeKind; label: string }[] = [
  { value: "png", label: "PNG" },
  { value: "svg", label: "SVG" },
];

type CodesProps = {
  links: readonly Coded[];
  /** What the file is called. */
  name: string;
  /** The list that goes in with them. */
  list: () => string;
  title?: string;
};
/** The codes of many links in one file, drawn one after the other. */
export function AllCodes({ links, name, list, title = "All QR codes in one archive" }: CodesProps) {
  useLocale();
  const { work } = useWork();
  const [kind, setKind] = useState<CodeKind>("png");
  /** How many are drawn; null when nothing is going on. */
  const [drawn, setDrawn] = useState<number | null>(null);
  const stop = useRef(false);
  useEffect(
    () => () => {
      stop.current = true;
    },
    [],
  );
  const make = async () => {
    if (!links.length || drawn !== null || !once("codes")) return;
    stop.current = false;
    setDrawn(0);
    try {
      const made = await codesZip(links, { look: work.look, kind, list: list(), onDone: setDrawn, stopped: () => stop.current });
      if (!made) return;
      saveFile(made.archive, fileName(name, "zip"));
      if (made.dense) toast(plural(made.dense, "{count} link is too long for a QR code. Shorten its words.", "{count} links are too long for a QR code. Shorten their words."), { id: "dense" });
    } catch {
      toast.error(t("The file could not be made."), { id: "file" });
    } finally {
      setDrawn(null);
    }
  };
  useCommands([{ id: "codes", title: "Download all QR codes", group: "Result", run: () => void make(), when: links.length > 0 && drawn === null, also: "zip png svg" }]);
  return (
    <fieldset className="all-codes">
      <legend>{title}</legend>
      {drawn === null ? (
        <>
          <Choice label="Kind of file" value={kind} options={kinds} onPick={setKind} />
          <button type="button" className="btn paper" onClick={() => void make()} disabled={!links.length}>
            Download the codes
          </button>
          <p className="hint">
            <span>They look the way you have set it under QR code.</span> <Link href="/qr-code/">Change it there</Link>
          </p>
        </>
      ) : (
        <div role="status">
          <p data-user-content="">{t("Drawing the codes: {done} of {count}", { done: drawn, count: links.length })}</p>
          <progress value={drawn} max={links.length} aria-label={t("Drawing the codes")} />
          <button
            type="button"
            className="btn small paper"
            onClick={() => {
              // It appears where the other button was: the second click of a double click must not stop what the first began.
              if (once("codes")) stop.current = true;
            }}
          >
            Stop
          </button>
        </div>
      )}
    </fieldset>
  );
}
