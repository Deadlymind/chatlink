"use client";
import { CircleAlert, Printer } from "lucide-react";
import { useMemo, useState } from "react";
import { t } from "@/i18n";
import { fileName, picture, SendMenu, toast, useCommands } from "@/kit";
import { LinkFields } from "@/link/fields";
import { useHomeCountry } from "@/link/phones";
import { useAsked } from "@/link/query";
import type { PrintWork } from "@/link/seeds";
import { UndoButtons } from "@/link/undo";
import { isReal, useLink, useMessage, useShop, useWork } from "@/link/work";
import { sample } from "@/lib/templates";
import { useDrawing } from "@/parts/code";
import { CustomerPhone } from "@/parts/customer";
import { AreaField, Choice, SliderField, TextField, Toggle } from "@/parts/fields";
import { PageArt } from "@/parts/piece-art";
import { Pop } from "@/parts/pop";
import { canSheet, type Cut, facts, type Job, type Kind, layOut, paperOf, papers, pieceOf, planSheet, type Scheme, schemes, sizeOf } from "@/print/pieces";
import { drawnFor, pagesSvg, usePieceWords, useSetter, usualWords } from "@/print/words";
import { Desk } from "@/shell/desk";
import { useLocale } from "@/use-locale";
import { answerTo } from "./answer";
import { nameOf, saveFile } from "./export";
import { Doubts, LookControls } from "./look";
import "./print.css";

const drawing = (d: string) => (
  <svg viewBox="0 0 40 30" width="40" height="30" aria-hidden="true">
    <path d={d} fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinejoin="round" />
  </svg>
);
const kinds: readonly { value: Kind; label: string; art: ReturnType<typeof drawing> }[] = [
  { value: "sticker", label: "Sticker", art: drawing("M11 3h18a3 3 0 0 1 3 3v14a3 3 0 0 1-3 3H13l-5 5V6a3 3 0 0 1 3-3zM20 13h7v5h-7z") },
  { value: "tent", label: "Table tent", art: drawing("M4 26L12 6h22l4 20zM12 6L8 26M24 14h7v6h-6z") },
  { value: "notice", label: "Notice", art: drawing("M11 2h18v26H11zM15 7h10v6H15zM15 17h6v6h-6z") },
  { value: "card", label: "Card", art: drawing("M5 6h30v18H5zM22 11h8v8h-8zM9 12h8M9 17h5") },
  { value: "strip", label: "Strip", art: drawing("M2 10h36v10H2zM5 13h5v4H5zM15 15h17") },
];
const isKind = (value: unknown): value is Kind => kinds.some((one) => one.value === value);
const cuts: readonly { value: Cut; label: string }[] = [
  { value: "bubble", label: "Speech bubble" },
  { value: "round", label: "Round" },
  { value: "square", label: "Square" },
];
const grounds: readonly { value: Scheme; name: string }[] = [
  { value: "yellow", name: "Yellow" },
  { value: "mint", name: "Mint" },
  { value: "green", name: "Green" },
  { value: "night", name: "Forest green" },
  { value: "paper", name: "White, saves ink" },
];

/** Things to print with the code of the link: laid out in millimetres, drawn the same way on screen and in the file. */
export function PrintTool() {
  const language = useLocale();
  const { work, change } = useWork();
  const home = useHomeCountry();
  const message = useMessage();
  const view = useLink(message);
  const usualPaper = paperOf(view.state === "example" ? home : view.country);
  const job = useMemo<Job>(() => ({ ...work.print, paper: work.print.paper ?? usualPaper }), [work.print, usualPaper]);
  const shop = useShop(view);
  const code = useDrawing(view.url, work.look);
  const [busy, setBusy] = useState(false);
  const number = view.written;
  const words = usePieceWords(job, number);
  const set = useSetter(words);
  const usual = usualWords(job.kind);
  const example = work.words.template === sample.id;
  const alter = (patch: Partial<PrintWork>, label?: string) => change("print", (now) => ({ print: { ...now.print, ...patch } }), label);
  useAsked(["piece"], ({ piece }) => {
    if (isKind(piece) && piece !== job.kind) alter({ kind: piece });
  });

  const page = useMemo(() => code && layOut(job, code, words, set), [job, code, words, set]);
  const known = useMemo(() => code && facts(pieceOf(job, code, words, set)), [job, code, words, set]);
  const sheet = job.sheet && canSheet(job) ? planSheet(job) : null;
  const size = sizeOf(job);
  const mm = new Intl.NumberFormat(language, { maximumFractionDigits: 0 });
  const fine = new Intl.NumberFormat(language, { maximumFractionDigits: 1, minimumFractionDigits: 1 });
  const name = `${nameOf(work.label, view.digits)} ${t(kinds.find((one) => one.value === job.kind)?.label ?? "").toLowerCase()}`;

  /** Draws the page once more, with outlines instead of letters, and hands it on. */
  const make = async (kind: "pdf" | "svg" | "png"): Promise<File> => {
    if (!code) throw new Error("There is no code to print.");
    const { set: exact, drawn } = await drawnFor(words);
    const final = layOut(job, code, words, exact);
    if (kind === "pdf") {
      const { pagesToPdf } = await import("@/print/pdf");
      return new File([await pagesToPdf([final], name, drawn)], fileName(name, "pdf"), { type: "application/pdf" });
    }
    const svg = pagesSvg(final, name, drawn);
    if (kind === "svg") return new File([svg], fileName(name, "svg"), { type: "image/svg+xml" });
    const address = URL.createObjectURL(svg);
    try {
      const image = new Image();
      image.src = address;
      await image.decode();
      const canvas = document.createElement("canvas");
      // 300 dots to the inch, as printers want it.
      canvas.width = Math.round((final.width / 25.4) * 300);
      canvas.height = Math.round((final.height / 25.4) * 300);
      const pen = canvas.getContext("2d");
      if (!pen) throw new Error("This browser gives no canvas.");
      pen.drawImage(image, 0, 0, canvas.width, canvas.height);
      return new File([await picture(canvas)], fileName(name, "png"), { type: "image/png" });
    } finally {
      URL.revokeObjectURL(address);
    }
  };
  const give = (kind: "pdf" | "svg" | "png") => {
    if (!code || busy || !isReal(view)) return;
    setBusy(true);
    make(kind)
      .then((file) => saveFile(file, file.name))
      .catch(() => toast.error(t("The file could not be made."), { id: "file" }))
      .finally(() => setBusy(false));
  };
  useCommands([
    { id: "pdf", title: "Download PDF", group: "Result", keys: "mod+s", run: () => give("pdf"), when: !!code },
    { id: "print-svg", title: "Download SVG", group: "Result", run: () => give("svg"), when: !!code },
    { id: "print-png", title: "Download PNG", group: "Result", run: () => give("png"), when: !!code },
  ]);

  return (
    <Desk
      className="print-desk"
      title="Print it"
      lead="A sticker for the door, a tent for the table, a notice for the wall. Your code and your words, at the size of real paper."
      tools={<UndoButtons areas={["number", "words", "look", "print", "keep"]} />}
      controls={
        <>
          <Choice className="kinds" label="What do you need?" value={job.kind} options={kinds} onPick={(kind) => alter({ kind })} />
          <section className="print-link">
            <h2>The link in the code</h2>
            <LinkFields view={view} message={message} />
          </section>
          <section className="panel">
            <h2>Words on it</h2>
            <TextField label="Headline" dir="auto" maxLength={120} value={job.headline ?? usual.headline} onText={(headline) => alter({ headline }, "headline")} />
            <AreaField label="Small words" dir="auto" maxLength={240} rows={2} value={job.line ?? usual.line} onText={(line) => alter({ line }, "line")} />
            {job.headline !== null || job.line !== null ? (
              <button type="button" className="link-btn" onClick={() => alter({ headline: null, line: null })}>
                Back to the suggested words
              </button>
            ) : null}
            <Toggle label="Print the number too" on={job.number} onChange={(shown) => alter({ number: shown })} hint="For everybody who has no camera at hand." />
          </section>
          <section className="panel">
            <h2>Colour and size</h2>
            <fieldset className="colour">
              <legend>Colour of the paper</legend>
              <div className="swatches">
                {grounds.map(({ value, name: title }) => (
                  <label key={value} title={t(title)}>
                    <input type="radio" name="scheme" checked={job.scheme === value} aria-label={t(title)} onChange={() => alter({ scheme: value })} />
                    <span style={{ background: schemes[value].ground }} aria-hidden="true" />
                  </label>
                ))}
              </div>
            </fieldset>
            {job.kind === "sticker" ? (
              <>
                <Choice label="Shape" value={job.cut} options={cuts} onPick={(cut) => alter({ cut })} />
                <SliderField label="Width" unit="mm" value={job.sticker} min={40} max={190} onNumber={(sticker) => alter({ sticker: Math.round(sticker) }, "size")} />
              </>
            ) : null}
            {job.kind === "strip" ? <SliderField label="Width" unit="mm" value={job.strip} min={100} max={190} onNumber={(strip) => alter({ strip: Math.round(strip) }, "size")} /> : null}
            {job.kind === "notice" ? (
              <Choice
                label="Size"
                value={job.half ? "half" : "whole"}
                options={[
                  { value: "half", label: "Half a sheet" },
                  { value: "whole", label: "A whole sheet" },
                ]}
                onPick={(value) => alter({ half: value === "half" })}
              />
            ) : null}
            {canSheet(job) ? <Toggle label="Fill a whole sheet" on={job.sheet} onChange={(full) => alter({ sheet: full })} hint="As many as fit, with dashed lines to cut along." /> : null}
            {job.kind === "tent" || job.kind === "notice" || job.sheet ? (
              <Choice
                label="Paper"
                value={job.paper}
                options={Object.entries(papers).map(([value]) => ({ value: value as Job["paper"], label: value === "A4" ? "A4" : "US Letter" }))}
                onPick={(paper) => alter({ paper })}
              />
            ) : null}
            {job.kind === "tent" || job.sheet ? null : <Toggle label="3 mm of extra colour" on={job.bleed} onChange={(bleed) => alter({ bleed })} hint="Print shops ask for it: they cut a little inside, and no white edge is left." />}
          </section>
        </>
      }
      stage={
        <div className="stage">
          {page && code && known ? (
            <figure className={`print-stage kind-${job.kind}${sheet ? " on-sheet" : ""}`}>
              <PageArt page={page} label={t("Preview of the page to print")} />
              <figcaption>
                <p data-user-content="">
                  {sheet ? t("{count} pieces on one sheet, each {width} × {height} mm.", { count: sheet.columns * sheet.rows, width: mm.format(size.width), height: mm.format(size.height) }) : t("{width} × {height} mm.", { width: mm.format(size.width), height: mm.format(size.height) })}{" "}
                  {t("The code is {width} cm wide and scans from about {distance} cm away.", { width: fine.format(known.code / 10), distance: mm.format(Math.round(known.code)) })}
                </p>
                {known.square < 0.4 ? (
                  <p className="print-doubt">
                    <CircleAlert size={20} strokeWidth={2.25} aria-hidden="true" />
                    <span>The squares of the code are smaller than 0.4 mm. Make the piece larger, or shorten the words in the link.</span>
                  </p>
                ) : null}
                {/* A little more than six points: below that, print shops ask back. */}
                {known.words && known.words < 2.2 ? (
                  <p className="print-doubt">
                    <CircleAlert size={20} strokeWidth={2.25} aria-hidden="true" />
                    <span>Some words come out very small. Shorten them, leave something out, or make the piece larger.</span>
                  </p>
                ) : null}
                <Doubts drawing={code} />
              </figcaption>
            </figure>
          ) : (
            <p className="fault">This link is too long for a QR code. Shorten the message.</p>
          )}
        </div>
      }
      main={{ label: busy ? "One moment" : "Download PDF", icon: Printer, run: () => give("pdf"), disabled: !code }}
      more={
        <>
          <button type="button" className="btn paper" onClick={() => give("svg")} disabled={!code}>
            Download SVG
          </button>
          <button type="button" className="btn paper" onClick={() => give("png")} disabled={!code}>
            Download PNG
          </button>
          <Pop
            label={t("Look of the code")}
            button={(opener) => (
              <button type="button" className="link-btn" {...opener}>
                Look of the code
              </button>
            )}
          >
            <LookControls />
          </Pop>
          {code && view.state === "ready" ? <SendMenu like={{ name: "print.pdf", type: "application/pdf" }} make={async () => [await make("pdf")]} className="link-btn" /> : null}
          {job.kind === "tent" ? (
            <ol className="steps">
              <li>Print it at actual size, on paper a little thicker than usual.</li>
              <li>Fold it along the three dashed lines, all in the same direction.</li>
              <li>Glue the narrow flap to the inside of the other edge.</li>
            </ol>
          ) : (
            <p className="hint">Print it at actual size. “Fit to page” would change the measurements.</p>
          )}
        </>
      }
      phone={<CustomerPhone message={message} name={shop} number={number} answer={answerTo(example)} />}
    />
  );
}
