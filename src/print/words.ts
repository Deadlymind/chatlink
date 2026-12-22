"use client";
import { useEffect, useMemo, useState } from "react";
import { rtl, t } from "@/i18n";
import { useLocale } from "@/use-locale";
import { type Drawn, pageToSvg, type Page } from "./page";
import type { Setter } from "./letters";
import { type Job, type Kind, roughSetter, type Words } from "./pieces";

/** What a piece says as long as its owner has not written something else. */
const usual: Record<Kind, { headline: string; line: string }> = {
  sticker: { headline: "Closed? Ask anyway.", line: "Scan the code. The first words are already typed." },
  tent: { headline: "Order without waving", line: "Scan the code, change the words if you like, and send them." },
  notice: { headline: "Questions? Write to us.", line: "Scan the code. Your phone opens a chat, and the first words are already typed." },
  card: { headline: "One question left?", line: "Scan the code. The first words are already typed." },
  strip: { headline: "A question about this invoice?", line: "Scan the code. The first words are already typed." },
};

/** Words that run from right to left, whatever language the page is in. */
const runsLeft = (text: string): boolean => /^[^\p{L}]*[\u0590-\u08ff\ufb1d-\ufefc]/u.test(text);

export function usePieceWords(job: Pick<Job, "kind" | "headline" | "line">, number: string): Words {
  const language = useLocale();
  return useMemo(() => {
    const headline = job.headline ?? t(usual[job.kind].headline);
    return { headline: headline.trim(), line: (job.line ?? t(usual[job.kind].line)).trim(), number, rtl: headline.trim() ? runsLeft(headline) : language !== "en" && rtl() };
  }, [job.kind, job.headline, job.line, number, language]);
}
export const usualWords = (kind: Kind): { headline: string; line: string } => ({ headline: t(usual[kind].headline), line: t(usual[kind].line) });

/** Measures words with the real typeface as soon as it is there; until then a good guess has to do. */
export function useSetter(words: Words): Setter {
  const [setter, setSetter] = useState<{ set: Setter } | null>(null);
  const text = [words.headline, words.line, words.number].join("\n");
  useEffect(() => {
    let active = true;
    void import("./letters")
      .then(({ lettersFor }) => lettersFor(text.split("\n"), "small"))
      .then((set) => {
        if (active) setSetter({ set });
      });
    return () => {
      active = false;
    };
  }, [text]);
  return setter?.set ?? roughSetter;
}

/** Everything a file for print needs, loaded when somebody asks for one. */
export async function drawnFor(words: Words): Promise<{ set: Setter; drawn: Drawn }> {
  const { lettersFor } = await import("./letters");
  const set = await lettersFor([words.headline, words.line, words.number], "large");
  return { set, drawn: (text, weight) => set(text, weight).outline };
}
export const pagesSvg = (page: Page, title: string, drawn: Drawn): Blob => new Blob([pageToSvg(page, title, drawn)], { type: "image/svg+xml" });
