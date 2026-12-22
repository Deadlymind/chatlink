"use client";
import Link from "next/link";
import { t } from "@/i18n";
import { toast } from "@/kit";
import { useWork } from "@/link/work";
import { gapsIn, inLanguage, templateOf } from "@/lib/templates";
import { useLocale } from "@/use-locale";
import { Gapped } from "@/parts/gapped";
import "./lines.css";

/** A few of the opening lines, from very short to a whole order. */
const picked = ["cs-hours", "ec-stock", "ap-book", "ge-qr", "or-place", "cs-callback", "ec-shipping", "sa-quote"] as const;

export const useTakeLine = () => {
  const { change, undo } = useWork();
  return (id: string) => {
    change("words", { words: { text: "", template: id }, editing: null });
    document.getElementById("generator")?.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    document.getElementById("words")?.focus({ preventScroll: true });
    toast(gapsIn(templateOf(id)?.body ?? "").length ? t("The words are in the bubble. Fill in the gaps.") : t("The words are in the bubble."), { id: "line", action: { label: t("Undo"), onClick: undo } });
  };
};

export function OpeningLines() {
  useLocale();
  const take = useTakeLine();
  return (
    <section className="lines-home" aria-labelledby="lines-title">
      <div>
        <h2 id="lines-title">Lines to pick up</h2>
        <p>Most people hesitate over the first sentence. Take one, and only the gaps are left to fill.</p>
        <Link className="btn paper" href="/templates/">
          See all opening lines
        </Link>
      </div>
      <ul>
        {picked.map((id) => {
          const line = templateOf(id);
          return line ? (
            <li key={id}>
              <button type="button" className="bubble you" onClick={() => take(id)}>
                <span className="sr">{t("Use this line:")} </span>
                <Gapped text={inLanguage(line.body)} />
              </button>
            </li>
          ) : null;
        })}
      </ul>
    </section>
  );
}
