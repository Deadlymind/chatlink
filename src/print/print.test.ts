import { describe, expect, it } from "vitest";
import { drawQr, defaultLook, type Drawing } from "@/qr/draw";
import { type Item, type Page, pageToSvg } from "./page";
import { pagesToPdf } from "./pdf";
import { defaultJob, facts, flap, type Job, type Kind, layOut, paperOf, papers, pieceOf, planSheet, roughSetter, sizeOf, type Words } from "./pieces";

const drawing = drawQr("https://wa.me/12025550143?text=Hi%2C%20can%20you%20keep%20a%20rye%20loaf%20for%20me%20until%20five%3F", defaultLook) as Drawing;
const words: Words = { headline: "Closed? Ask anyway.", line: "Scan the code. The first words are already typed.", number: "+1 202 555 0143", rtl: false };
const long: Words = { ...words, headline: "Donaudampfschifffahrtsgesellschaft geschlossen, bitte schreiben Sie uns", line: "Wir antworten von Montag bis Freitag zwischen neun und achtzehn Uhr, am Samstag bis vierzehn Uhr und sonntags nur manchmal." };
const job = (patch: Partial<Job>): Job => ({ ...defaultJob, ...patch });
const kinds: Kind[] = ["sticker", "tent", "notice", "card", "strip"];

describe("pieces of paper", () => {
  it("have the sizes a printer knows", () => {
    expect(sizeOf(job({ kind: "card" }))).toEqual({ width: 85, height: 55 });
    expect(sizeOf(job({ kind: "notice", half: false }))).toEqual({ width: 210, height: 297 });
    expect(sizeOf(job({ kind: "notice", paper: "Letter" }))).toEqual({ width: 139.7, height: 215.9 });
    // The tent: a flap to glue, then three sides that are equally high.
    expect(sizeOf(job({ kind: "tent" })).height * 3 + flap).toBeCloseTo(297);
  });

  it("lie on the paper that people have in that country", () => {
    expect(["US", "CA", "MX", "PH", "GB", "DE", "JP", "BR"].map(paperOf)).toEqual(["Letter", "Letter", "Letter", "Letter", "A4", "A4", "A4", "A4"]);
    // A third of a sheet of letter paper, after the flap.
    expect(sizeOf(job({ kind: "tent", paper: "Letter" }))).toEqual({ width: 215.9, height: (279.4 - 15) / 3 });
  });
  it("fit on a sheet as often as one can count by hand", () => {
    // 210 mm less 2 × 8 for the edge: two cards of 85. 297 less 16: five of 55.
    expect(planSheet(job({ kind: "card" }))).toMatchObject({ columns: 2, rows: 5 });
    // Stickers of 50 with 4 between them: three beside each other, and four rows of 56.5.
    expect(planSheet(job({ sticker: 50 }))).toMatchObject({ columns: 3, rows: 4 });
    for (const paper of ["A4", "Letter"] as const) {
      for (const sticker of [40, 50, 80, 100]) {
        const one = job({ sticker, paper });
        const { columns, rows, left, top, gap } = planSheet(one);
        const { width, height } = sizeOf(one);
        expect(left).toBeGreaterThanOrEqual(8);
        expect(top).toBeGreaterThanOrEqual(8);
        expect(left * 2 + columns * width + (columns - 1) * gap).toBeCloseTo(papers[paper].width);
        expect(top * 2 + rows * height + (rows - 1) * gap).toBeCloseTo(papers[paper].height);
      }
    }
  });

  it("keep code and words inside, also long words, and never let them touch", () => {
    for (const kind of kinds) {
      for (const cut of ["bubble", "round", "square"] as const) {
        for (const text of [words, long, { ...words, line: "", number: "" }]) {
          const one = job({ kind, cut });
          const piece = kind === "tent" ? layOut(one, drawing, text, roughSetter).placed[0].piece : pieceOf(one, drawing, text, roughSetter);
          const code = piece.items.find((item): item is Extract<Item, { kind: "code" }> => item.kind === "code");
          if (!code) throw new Error("no code");
          expect(code.x).toBeGreaterThanOrEqual(0);
          expect(code.x + code.size).toBeLessThanOrEqual(piece.width + 0.01);
          expect(code.y + code.size).toBeLessThanOrEqual(piece.height + 0.01);
          for (const item of piece.items) {
            if (item.kind !== "words") continue;
            const { width } = roughSetter(item.text, item.weight);
            const note = `${kind} ${cut}: ${item.text}`;
            expect(item.x, note).toBeGreaterThanOrEqual(-0.01);
            expect(item.x + width * item.size, note).toBeLessThanOrEqual(piece.width + 0.01);
            expect(item.y, note).toBeLessThanOrEqual(piece.height + 0.01);
            const apart = item.x + width * item.size <= code.x + 0.05 || item.x >= code.x + code.size - 0.05 || item.y <= code.y + 0.05 || item.y - 0.72 * item.size >= code.y + code.size - 0.05;
            expect(apart, note).toBe(true);
          }
        }
      }
    }
  });

  it("never tear the number over two lines, whatever the paper and the shape", () => {
    for (const kind of kinds) {
      for (const cut of ["bubble", "round", "square"] as const) {
        for (const number of ["+1 202 555 0143", "+44 20 7946 0958", "+49 171 1234567"]) {
          const one = job({ kind, cut });
          const text = { ...words, number };
          const piece = kind === "tent" ? layOut(one, drawing, text, roughSetter).placed[0].piece : pieceOf(one, drawing, text, roughSetter);
          const lines = piece.items.flatMap((item) => (item.kind === "words" ? [item.text.replace(/\s/g, " ")] : []));
          expect(lines, `${kind} ${cut}`).toContain(number);
        }
      }
    }
  });

  it("know how large the code comes out", () => {
    const piece = pieceOf(job({ kind: "card" }), drawing, words, roughSetter);
    const { code, square } = facts(piece);
    const item = piece.items.find((one): one is Extract<Item, { kind: "code" }> => one.kind === "code");
    expect(square * drawing.code.size).toBeCloseTo(code);
    // With its margin of four squares on each side it fills its place.
    expect(code + square * 8).toBeCloseTo(item?.size ?? 0);
  });
});

describe("the files", () => {
  const none = () => [];
  it("are PDFs with pages of the right size, and with a trim box when colour runs over", async () => {
    const text = async (page: Page) => new TextDecoder("latin1").decode(await (await pagesToPdf([page], "Sticker für Ana", none, new Date(Date.UTC(2026, 0, 2)))).arrayBuffer());
    const plain = await text(layOut(job({ kind: "notice", half: false }), drawing, words, roughSetter));
    expect(plain.startsWith("%PDF-1.")).toBe(true);
    expect(plain.trimEnd().endsWith("%%EOF")).toBe(true);
    // A4 in points: 210 / 25.4 × 72 = 595.276, 297 / 25.4 × 72 = 841.89.
    const [, width, height] = /\/MediaBox \[0 0 ([\d.]+) ([\d.]+)\]/.exec(plain) ?? [];
    expect(Number(width)).toBeCloseTo(595.276, 1);
    expect(Number(height)).toBeCloseTo(841.89, 1);
    const cut = await text(layOut(job({ kind: "card", bleed: true }), drawing, words, roughSetter));
    // 3 mm are 8.504 points.
    const trim = /\/TrimBox \[([^\]]+)\]/.exec(cut)?.[1].split(" ").map(Number) ?? [];
    expect(trim[0]).toBeCloseTo(8.504, 1);
    expect(trim[2] - trim[0]).toBeCloseTo((85 / 25.4) * 72, 1);
    // Every entry of the table at the end points at its object.
    const start = Number(/startxref\s+(\d+)/.exec(plain)?.[1]);
    const entries = [...plain.slice(start).matchAll(/^(\d{10}) 00000 n/gm)].map(([, at]) => Number(at));
    expect(entries.length).toBeGreaterThan(4);
    entries.forEach((at, index) => expect(plain.slice(at, at + 12)).toMatch(new RegExp(`^${index + 1} 0 obj`)));
  });
  it("place a piece ten times but describe it once", () => {
    const page = layOut(job({ kind: "card", sheet: true }), drawing, words, roughSetter);
    const svg = pageToSvg(page, "Cards", none);
    expect(page.placed).toHaveLength(20);
    expect(svg.match(/<g id="p-\d"/g)).toHaveLength(2);
    expect(svg).toMatch(/width="210mm" height="297mm"/);
    expect(svg).not.toMatch(/deadlymind|<text/);
  });
});
