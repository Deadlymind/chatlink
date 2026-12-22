"use client";
import { Download } from "lucide-react";
import { useState } from "react";
import { t } from "@/i18n";
import { copy, fileName, save, SendMenu, useCommands } from "@/kit";
import { LinkFields } from "@/link/fields";
import { UndoButtons } from "@/link/undo";
import { isReal, useLink, useMessage, useWork } from "@/link/work";
import { sample } from "@/lib/templates";
import { CodeArt, useDrawing } from "@/parts/code";
import { CustomerPhone } from "@/parts/customer";
import { Choice } from "@/parts/fields";
import { Ribbon } from "@/parts/ribbon";
import type { Part } from "@/qr/draw";
import { Desk } from "@/shell/desk";
import { useLocale } from "@/use-locale";
import { answerTo } from "./answer";
import { codePng, codeSvg, nameOf, textFile } from "./export";
import { Doubts, LookControls } from "./look";
import "./qr.css";

const widths = [256, 512, 1024, 2048] as const;

export function QrTool() {
  const language = useLocale();
  const { work } = useWork();
  const message = useMessage();
  const view = useLink(message);
  const drawing = useDrawing(view.url, work.look);
  const [width, setWidth] = useState<(typeof widths)[number]>(1024);
  const [lit, setLit] = useState<Part | null>(null);
  const example = work.words.template === sample.id;
  const name = nameOf(work.label, view.digits);

  const png = async () => new File([await codePng(drawing as NonNullable<typeof drawing>, width)], fileName(name, "png"), { type: "image/png" });
  const savePng = () => {
    if (drawing && isReal(view)) void png().then((file) => save(file, file.name));
  };
  const saveSvg = () => {
    if (drawing && isReal(view)) save(textFile(codeSvg(drawing), "image/svg+xml"), fileName(name, "svg"));
  };
  const copySvg = () => {
    if (drawing && isReal(view)) void copy(codeSvg(drawing), t("SVG code copied"));
  };
  const copyLink = () => {
    if (isReal(view)) void copy(view.url, t("Link copied"));
  };
  useCommands([
    { id: "png", title: "Download PNG", group: "Result", keys: "mod+s", run: savePng, when: !!drawing },
    { id: "svg", title: "Download SVG", group: "Result", run: saveSvg, when: !!drawing },
    { id: "copy-svg", title: "Copy SVG code", group: "Result", run: copySvg, when: !!drawing },
    { id: "copy-link", title: "Copy link", group: "Result", keys: "mod+enter", run: copyLink },
  ]);
  // Squares of 0.4 mm are the smallest that phones read without trouble.
  const smallest = drawing ? Math.max(2, Math.ceil(drawing.size * 0.4) / 10) : 0;
  const decimal = new Intl.NumberFormat(language, { maximumFractionDigits: 1 });

  return (
    <Desk
      className="qr-desk"
      title="WhatsApp QR code"
      lead="Somebody scans it, the chat opens, and the words are already there."
      tools={<UndoButtons areas={["number", "words", "look", "keep"]} />}
      controls={
        <>
          <LinkFields view={view} message={message} />
          <section className="panel">
            <h2>Look of the code</h2>
            <LookControls full />
          </section>
        </>
      }
      stage={
        <div className="stage">
          {drawing ? (
            <figure className="qr-stage">
              <div className={view.state === "unfinished" ? "code waits" : "code"}>
                <CodeArt drawing={drawing} lit={lit} label={t("QR code for the WhatsApp link")} />
                {view.state === "unfinished" ? <p>Finish the number, then this code works.</p> : null}
              </div>
              <Ribbon parts={view.parts} lit={lit} onLight={setLit} />
              <figcaption>
                <p data-user-content="">{t("{count} squares on each side. Print it at least {width} cm wide.", { count: decimal.format(drawing.size - 2 * drawing.look.margin), width: decimal.format(smallest) })}</p>
                <Doubts drawing={drawing} />
              </figcaption>
            </figure>
          ) : (
            <p className="fault">This link is too long for a QR code. Shorten the message.</p>
          )}
        </div>
      }
      main={{ label: "Download PNG", icon: Download, run: savePng, disabled: !drawing }}
      more={
        <>
          <Choice className="qr-widths" label="Width of the PNG in pixels" value={width} options={widths.map((value) => ({ value, label: String(value) }))} onPick={setWidth} />
          <button type="button" className="btn paper" onClick={saveSvg} disabled={!drawing}>
            Download SVG
          </button>
          <button type="button" className="btn paper" onClick={copyLink}>
            Copy link
          </button>
          <button type="button" className="link-btn" onClick={copySvg} disabled={!drawing}>
            Copy SVG code
          </button>
          {drawing && view.state === "ready" ? <SendMenu like={{ name: "code.png", type: "image/png" }} make={async () => [await png()]} className="link-btn" /> : null}
        </>
      }
      phone={<CustomerPhone message={message} name={work.label.trim() || (example ? "Santos Bakery" : "")} number={view.phone?.international || `+${view.digits}`} answer={answerTo(example)} />}
    />
  );
}
