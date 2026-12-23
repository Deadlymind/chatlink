"use client";
import Link from "next/link";
import { useMemo } from "react";
import { t } from "@/i18n";
import { buttonSeed, shown } from "@/link/seeds";
import { useLink, useMessage, useWork } from "@/link/work";
import { chatIcon, readableOn, safeColor } from "@/lib/html";
import { PieceArt } from "@/parts/piece-art";
import { useDrawing } from "@/parts/code";
import { usePieceWords, useSetter } from "@/print/words";
import { defaultJob, type Job, pieceOf } from "@/print/pieces";
import type { Drawing } from "@/qr/draw";
import { useLocale } from "@/use-locale";
import "./places.css";

function Printed({ job, drawing, number, label }: { job: Job; drawing: Drawing; number: string; label: string }) {
  const words = usePieceWords(job, number);
  const set = useSetter(words);
  const piece = useMemo(() => pieceOf(job, drawing, words, set), [job, drawing, words, set]);
  return <PieceArt piece={piece} label={label} />;
}

const door: Job = { ...defaultJob, kind: "sticker", cut: "bubble", scheme: "yellow" };
const tent: Job = { ...defaultJob, kind: "tent", scheme: "green" };
const strip: Job = { ...defaultJob, kind: "strip", scheme: "mint", strip: 112 };

/** Four places for the link, each drawn by the tool that makes it, with whatever stands in the bubbles above. */
export function Places() {
  useLocale();
  const { work } = useWork();
  const view = useLink(useMessage());
  const drawing = useDrawing(view.url, work.look);
  const number = view.phone?.international || `+${view.digits}`;
  const color = safeColor(work.button.color, buttonSeed.color);
  if (!drawing) return null;
  return (
    <section className="places" aria-labelledby="places-title">
      <h2 id="places-title">Where it can stand</h2>
      <p className="places-lead">Every code here is the one from above, with your number and your words.</p>
      <div className="places-grid">
        <article className="place-door">
          <div className="door" aria-hidden="true">
            <div className="pane">
              <Printed job={door} drawing={drawing} number={number} label="" />
            </div>
            <i />
          </div>
          <div>
            <h3>On the door</h3>
            <p>After closing time, the sticker keeps talking.</p>
            <Link href="/print/?piece=sticker">Make a door sticker</Link>
          </div>
        </article>
        <article className="place-site">
          <div className="window" aria-hidden="true">
            <div className="window-bar">
              <span translate="no">santos-bakery.example</span>
            </div>
            <div className="window-page">
              <b data-user-content="">Santos Bakery</b>
              <i />
              <i />
              <i />
              <div className="bubble you window-hello" data-user-content="">
                {shown(work.button, buttonSeed, "welcomeText")}
              </div>
              <div className="window-btn" style={{ background: color, color: readableOn(color) }} data-user-content="">
                <span dangerouslySetInnerHTML={{ __html: chatIcon }} />
                {shown(work.button, buttonSeed, "label")}
              </div>
            </div>
          </div>
          <div>
            <h3>On your website</h3>
            <p>A few lines of code. It can know your opening hours and offer several people.</p>
            <Link href="/website-button/">Make a website button</Link>
          </div>
        </article>
        <article className="place-table">
          <div className="table" aria-hidden="true">
            <Printed job={tent} drawing={drawing} number={number} label="" />
          </div>
          <div>
            <h3>On the table</h3>
            <p>One sheet of paper, folded three times. It stands by itself.</p>
            <Link href="/print/?piece=tent">Fold a table tent</Link>
          </div>
        </article>
        <article className="place-bill">
          <div className="bill" aria-hidden="true">
            <i />
            <i />
            <i />
            <b>{t("Total")}</b>
            <Printed job={strip} drawing={drawing} number={number} label="" />
          </div>
          <div>
            <h3>At the foot of an invoice</h3>
            <p>Questions come as a message, with the right first words.</p>
            <Link href="/print/?piece=strip">Print a strip</Link>
          </div>
        </article>
      </div>
    </section>
  );
}
