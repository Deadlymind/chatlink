"use client";
import { Download, ExternalLink, Palette, Plus } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { t } from "@/i18n";
import { copy, fileName, save, SendMenu, useCommands } from "@/kit";
import { KeepLink, RecentLinks } from "@/link/keep";
import { useStart } from "@/link/query";
import { UndoButtons } from "@/link/undo";
import { isReal, useLink, useMessage, useNumber, useWork } from "@/link/work";
import { sample, withFill } from "@/lib/templates";
import { CodeArt, useDrawing } from "@/parts/code";
import { Composer } from "@/parts/composer";
import { CustomerPhone } from "@/parts/customer";
import { NumberField } from "@/parts/number";
import { Pop } from "@/parts/pop";
import { Ribbon } from "@/parts/ribbon";
import { Sheet } from "@/parts/sheet";
import { Tabs } from "@/parts/tabs";
import type { Part } from "@/qr/draw";
import { answerTo } from "@/tools/answer";
import { codePng, codeSvg, nameOf, textFile } from "@/tools/export";
import { Doubts, LookControls } from "@/tools/look";
import { useLocale } from "@/use-locale";
import "./hero.css";

const areas = ["number", "words", "keep", "look"] as const;

/** The first screen: a chat somebody writes in, and the link that grows out of it. */
export function Hero() {
  useLocale();
  useStart();
  const { work, change } = useWork();
  const message = useMessage();
  const view = useLink(message);
  const number = useNumber();
  const drawing = useDrawing(view.url, work.look);
  const [lit, setLit] = useState<Part | null>(null);
  const [side, setSide] = useState<"code" | "phone">("code");
  const [sheet, setSheet] = useState(false);
  const example = work.words.template === sample.id;
  const real = view.state === "ready";

  const copyLink = () => {
    if (isReal(view)) void copy(view.url, t("Link copied"));
  };
  const name = nameOf(work.label, view.digits);
  const png = async (width: number) => new File([await codePng(drawing as NonNullable<typeof drawing>, width)], fileName(name, "png"), { type: "image/png" });
  const savePng = () => {
    if (drawing && isReal(view)) void png(1024).then((file) => save(file, file.name));
  };
  const saveSvg = () => {
    if (drawing && isReal(view)) save(textFile(codeSvg(drawing), "image/svg+xml"), fileName(name, "svg"));
  };
  const startAgain = () => change("words", { words: { text: "", template: sample.id }, label: "", folder: "", editing: null });
  useCommands([
    { id: "copy-link", title: "Copy link", group: "Link", keys: "mod+enter", run: copyLink },
    { id: "png", title: "Download PNG", group: "Link", keys: "mod+s", run: savePng, when: !!drawing },
    { id: "svg", title: "Download SVG", group: "Link", run: saveSvg, when: !!drawing },
    { id: "new-link", title: "New link", group: "Link", run: startAgain },
  ]);

  const phone = <CustomerPhone message={message} name={work.label.trim() || (example ? "Santos Bakery" : "")} number={view.phone?.international || `+${view.digits}`} answer={answerTo(example)} />;
  return (
    <section id="generator" className="hero">
      <div className="hero-write">
        <h1>Say it for them</h1>
        <p className="lead">A WhatsApp link that opens the chat with your customer&apos;s first words already typed.</p>
        <div className={`bubble them number-bubble${lit === "number" ? " lit" : ""}`}>
          <NumberField
            label="Your WhatsApp number"
            view={view}
            value={work.phone}
            onWrite={number.write}
            onChoose={number.choose}
            onLink={(phoneText, country, words) => change("number", { phone: phoneText, country, words: { text: words } })}
            onFocus={() => setLit("number")}
            onBlur={() => setLit(null)}
          />
        </div>
        <div className={`bubble you words-bubble${lit === "words" ? " lit" : ""}`}>
          <Composer
            label="What your customer will say"
            message={message}
            base={work.words.base}
            fills={work.words.fills}
            onMessage={(text, label) => change("words", { words: { text } }, label)}
            onFill={(gap, value) => change("words", (now) => ({ words: withFill(now.words, gap, value) }), `gap ${gap}`)}
            onTemplate={(template) => change("words", { words: { text: "", template } })}
            onFocus={() => setLit("words")}
            onBlur={() => setLit(null)}
            onSend={() => {
              if (matchMedia("(max-width: 940px)").matches) setSheet(true);
              else setSide("phone");
            }}
          >
            <UndoButtons areas={areas} />
          </Composer>
        </div>
      </div>

      <div className="hero-side">
        <Tabs
          label="Result"
          value={side}
          onPick={setSide}
          tabs={[
            { value: "code", label: "QR code" },
            { value: "phone", label: "Customer's phone" },
          ]}
        >
          {side === "phone" ? (
            phone
          ) : (
            <div className="code-panel">
              {drawing ? (
                <div className={view.state === "unfinished" ? "code waits" : "code"}>
                  <CodeArt drawing={drawing} lit={lit} label={t("QR code for the WhatsApp link")} />
                  {view.state === "unfinished" ? <p>Finish the number, then this code works.</p> : null}
                </div>
              ) : (
                <p className="fault">This link is too long for a QR code. Shorten the message.</p>
              )}
              {drawing ? <Doubts drawing={drawing} /> : null}
              <div className="code-actions">
                <button type="button" className="btn paper" onClick={savePng} disabled={!drawing}>
                  <Download size={20} strokeWidth={2.5} aria-hidden="true" />
                  <span>PNG</span>
                </button>
                <button type="button" className="btn paper" onClick={saveSvg} disabled={!drawing}>
                  <Download size={20} strokeWidth={2.5} aria-hidden="true" />
                  <span>SVG</span>
                </button>
                <Pop
                  label={t("Look of the code")}
                  button={(opener) => (
                    <button type="button" className="icon-btn" aria-label={t("Change the look of the code")} title={t("Change the look of the code")} {...opener}>
                      <Palette size={22} strokeWidth={2.25} aria-hidden="true" />
                    </button>
                  )}
                >
                  <div className="hero-look">
                    <LookControls />
                    <Link href="/qr-code/">Size, border and error correction</Link>
                  </div>
                </Pop>
                {real && drawing ? <SendMenu like={{ name: "code.png", type: "image/png" }} make={async () => [await png(1024)]} className="icon-btn" iconSize={22} iconOnly /> : null}
              </div>
            </div>
          )}
        </Tabs>
      </div>

      <div className="hero-link">
        <Ribbon parts={view.parts} lit={lit} onLight={setLit} />
        <div className="link-actions">
          <button type="button" className="btn go big" onClick={copyLink}>
            Copy link
          </button>
          <button type="button" className="see btn paper big" onClick={() => setSheet(true)}>
            See it
          </button>
        </div>
      </div>

      <div className="hero-keep">
        <KeepLink view={view} />
        <div className="hero-more">
          {real ? (
            <a className="link-btn" href={view.url} target="_blank" rel="noopener noreferrer">
              <ExternalLink size={18} strokeWidth={2.5} aria-hidden="true" />
              <span>Open chat</span>
            </a>
          ) : null}
          <button type="button" className="link-btn" onClick={startAgain}>
            <Plus size={18} strokeWidth={2.5} aria-hidden="true" />
            <span>New link</span>
          </button>
        </div>
        <RecentLinks />
      </div>

      <Sheet open={sheet} onClose={() => setSheet(false)} title="Customer's phone">
        {phone}
      </Sheet>
    </section>
  );
}
