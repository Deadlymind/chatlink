import type { Drawing } from "@/qr/draw";
import { box, bubble, circle, type Outline } from "@/qr/outline";
import { fitText } from "./fit";
import type { Setter, Weight } from "./letters";
import type { Item, Page, Piece } from "./page";

/** Stickers, table tents, notices, cards and strips, laid out in millimetres. */

export type Kind = "sticker" | "tent" | "notice" | "card" | "strip";
export type Cut = "bubble" | "round" | "square";
export type Paper = "A4" | "Letter";
export type Scheme = "yellow" | "mint" | "green" | "night" | "paper";
export const papers: Record<Paper, { width: number; height: number }> = { A4: { width: 210, height: 297 }, Letter: { width: 215.9, height: 279.4 } };
/** Everywhere else a printer holds A4. */
const letterCountries = new Set("BZ CA CL CO CR GT MX NI PA PH PR SV US VE".split(" "));
export const paperOf = (country: string): Paper => (letterCountries.has(country) ? "Letter" : "A4");

export type Job = {
  kind: Kind;
  scheme: Scheme;
  cut: Cut;
  /** Width of a sticker or a strip in millimetres. */
  sticker: number;
  strip: number;
  /** Half a sheet or a whole one, for the notice. */
  half: boolean;
  paper: Paper;
  /** As many as fit on a sheet, instead of one at its own size. */
  sheet: boolean;
  /** Colour runs 3 mm over the cutting line, as print shops want it. */
  bleed: boolean;
  /** Null means the words the app suggests for this piece. */
  headline: string | null;
  line: string | null;
  /** Prints the number, for people without a camera at hand. */
  number: boolean;
};
export const defaultJob: Job = { kind: "sticker", scheme: "yellow", cut: "bubble", sticker: 100, strip: 180, half: true, paper: "A4", sheet: false, bleed: false, headline: null, line: null, number: true };

export type Words = { headline: string; line: string; number: string; /** Words that run from right to left. */ rtl: boolean };

const forest = "#0d2e22";
const white = "#ffffff";
type Colours = { ground: string; ink: string; bubble: string; onBubble: string };
export const schemes: Record<Scheme, Colours> = {
  yellow: { ground: "#ffe07a", ink: forest, bubble: white, onBubble: forest },
  mint: { ground: "#d8f3e3", ink: forest, bubble: "#ffe07a", onBubble: forest },
  green: { ground: "#007a53", ink: white, bubble: "#ffe07a", onBubble: forest },
  night: { ground: forest, ink: "#ffe07a", bubble: "#ffe07a", onBubble: forest },
  paper: { ground: white, ink: forest, bubble: white, onBubble: forest },
};

type Area = { x: number; y: number; width: number; height: number };
type Align = "start" | "middle";
/** A number is read and typed in one go, so it never goes over two lines. */
const inOnePiece = (number: string): string => number.replace(/\s/g, "\u00a0");
/** Letters stand on their line; the tall ones reach up this far. */
const capHeight = 0.72;
const leadings: Record<Weight, number> = { 800: 1.04, 400: 1.32 };

type Set = { items: Item[]; set: Setter; rtl: boolean };

/** How large the words may be in an area, and how high they stand then. */
function measure({ set }: Set, text: string, area: Pick<Area, "width" | "height">, weight: Weight, lines: number, most?: number) {
  const leading = leadings[weight];
  const fitted = fitText(text, { width: area.width, height: area.height, lines, leading, most }, (line) => set(line, weight).width);
  return { ...fitted, high: fitted.lines.length ? fitted.size * (capHeight + (fitted.lines.length - 1) * leading) : 0 };
}

/** Sets words into an area from its top, and says where they end. */
function write(to: Set, text: string, area: Area, options: { weight: Weight; colour: string; lines: number; most?: number; align?: Align; fromBottom?: boolean }): number {
  const { weight, colour, align = "start" } = options;
  const { lines, size, high } = measure(to, text, area, weight, options.lines, options.most);
  if (!lines.length || size <= 0) return options.fromBottom ? area.y + area.height : area.y;
  const top = options.fromBottom ? area.y + area.height - high : area.y;
  lines.forEach((line, at) => {
    const spare = area.width - to.set(line, weight).width * size;
    const x = area.x + (align === "middle" ? spare / 2 : to.rtl ? spare : 0);
    to.items.push({ kind: "words", text: line, x, y: top + size * (capHeight + at * leadings[weight]), size, weight, colour });
  });
  return options.fromBottom ? top : top + high;
}

/** The code in a bubble of its own colour, with its tail. Returns nothing: the place is given. */
function codeIn(to: Set, drawing: Drawing, x: number, y: number, size: number, options: { tail: number; side?: "left" | "right"; rim?: string }): void {
  const r = size * 0.11;
  const outline: Outline = options.tail ? bubble(x, y, size, size, r, options.tail, options.side) : box(x, y, size, size, r);
  to.items.push({ kind: "shape", outline, colour: drawing.look.background });
  if (options.rim) to.items.push({ kind: "rim", outline, colour: options.rim, width: Math.max(0.35, size * 0.012) });
  // The margin of the code is part of it; the round corners only touch that margin.
  const inset = Math.max(0, r * 0.3 - (drawing.look.margin * size) / drawing.size);
  to.items.push({ kind: "code", drawing, x: x + inset, y: y + inset, size: size - inset * 2 });
}

const rimFor = (scheme: Scheme, drawing: Drawing) => (scheme === "paper" && drawing.look.background.toLowerCase() === white ? forest : undefined);

/** Headline over the whole width, the code at the end, the small words beside it. */
function squareSticker(job: Job, drawing: Drawing, words: Words, set: Setter, width: number): Piece {
  const to: Set = { items: [], set, rtl: words.rtl };
  const { ground, ink } = schemes[job.scheme];
  const over = job.bleed ? 3 : 0;
  const tail = job.cut === "bubble" ? width * 0.13 : 0;
  const r = job.cut === "bubble" ? width * 0.13 : width * 0.06;
  const side = words.rtl ? "right" : "left";
  to.items.push({ kind: "shape", outline: job.cut === "bubble" ? bubble(-over, -over, width + over * 2, width + over * 2, r + over, tail + over * 0.4, side) : box(-over, -over, width + over * 2, width + over * 2, over ? 0 : r), colour: ground });
  const margin = width * 0.085;
  const code = width * 0.5;
  const codeX = words.rtl ? margin : width - margin - code;
  const codeY = width - margin - code;
  write(to, words.headline, { x: margin, y: margin * 1.05, width: width - margin * 2, height: codeY - margin * 1.8 }, { weight: 800, colour: ink, lines: 3, most: width * 0.17 });
  codeIn(to, drawing, codeX, codeY, code, { tail: 0, rim: rimFor(job.scheme, drawing) });
  const column = { x: words.rtl ? codeX + code + margin * 0.6 : margin, width: width - margin * 2.6 - code };
  let bottom = width - margin;
  if (job.number && words.number) bottom = write(to, inOnePiece(words.number), { ...column, y: codeY, height: code }, { weight: 800, colour: ink, lines: 1, most: width * 0.045, fromBottom: true }) - width * 0.035;
  if (words.line) write(to, words.line, { ...column, y: codeY, height: bottom - codeY }, { weight: 400, colour: ink, lines: 7, most: width * 0.056, fromBottom: true });
  return { width, height: width + tail, items: to.items };
}

function roundSticker(job: Job, drawing: Drawing, words: Words, set: Setter, width: number): Piece {
  const to: Set = { items: [], set, rtl: words.rtl };
  const { ground, ink } = schemes[job.scheme];
  const over = job.bleed ? 3 : 0;
  to.items.push({ kind: "shape", outline: circle(width / 2, width / 2, width / 2 + over), colour: ground });
  const code = width * 0.44;
  // The words above and below stay inside the circle: these widths are its chords at those heights.
  write(to, words.headline, { x: width * 0.19, y: width * 0.115, width: width * 0.62, height: width * 0.165 }, { weight: 800, colour: ink, lines: 2, most: width * 0.1, align: "middle", fromBottom: true });
  codeIn(to, drawing, (width - code) / 2, width * 0.32, code, { tail: 0, rim: rimFor(job.scheme, drawing) });
  const top = width * 0.8;
  const end = words.line ? write(to, words.line, { x: width * 0.19, y: top, width: width * 0.62, height: width * (job.number && words.number ? 0.075 : 0.12) }, { weight: 400, colour: ink, lines: 2, most: width * 0.046, align: "middle" }) : top - width * 0.03;
  if (job.number && words.number) write(to, inOnePiece(words.number), { x: width * 0.27, y: end + width * 0.03, width: width * 0.46, height: width * 0.05 }, { weight: 800, colour: ink, lines: 1, most: width * 0.044, align: "middle" });
  return { width, height: width, items: to.items };
}

/** Words on one side, the code on the other: a face of the tent, a card, a strip. */
function wide(job: Job, drawing: Drawing, words: Words, set: Setter, width: number, height: number, over = 0): Piece {
  const to: Set = { items: [], set, rtl: words.rtl };
  const { ground, ink } = schemes[job.scheme];
  to.items.push({ kind: "shape", outline: box(-over, -over, width + over * 2, height + over * 2), colour: ground });
  const margin = Math.min(height * 0.12, 9);
  const flat = width / height > 3.2;
  const tail = flat ? 0 : height * 0.09;
  const code = height - margin * 2 - tail;
  // On a strip the code comes first, on a tent the headline does.
  const first = flat !== words.rtl;
  const codeX = first ? margin : width - margin - code;
  codeIn(to, drawing, codeX, margin, code, { tail, side: words.rtl ? "right" : "left", rim: rimFor(job.scheme, drawing) });
  const gap = margin * (flat ? 1.1 : 1);
  const column = { x: first ? margin + code + gap : margin, width: width - code - margin * 2 - gap };
  const small = Math.min(height * (flat ? 0.17 : 0.085), 7);
  const notes: { text: string; weight: Weight; lines: number }[] = [];
  if (words.line) notes.push({ text: words.line, weight: 400, lines: flat ? 1 : 3 });
  if (job.number && words.number) notes.push({ text: inOnePiece(words.number), weight: 800, lines: 1 });
  const sizes = notes.map(({ text, weight, lines }) => measure(to, text, { width: column.width, height: height * 0.3 }, weight, lines, small));
  const between = small * 0.75;
  const below = sizes.reduce((sum, { high }) => sum + high + between, 0);
  const head = measure(to, words.headline, { width: column.width, height: height - margin * 2 - below }, 800, flat ? 2 : 3, height * (flat ? 0.34 : 0.3));
  // A strip has its words in the middle. Elsewhere the headline hangs from the top and the rest stands at the bottom.
  let at = flat ? (height - head.high - below) / 2 : margin * 1.05;
  write(to, words.headline, { ...column, y: at, height: height - margin * 2 - below }, { weight: 800, colour: ink, lines: flat ? 2 : 3, most: height * (flat ? 0.34 : 0.3) });
  at = flat ? at + head.high + between : height - margin - below + between;
  notes.forEach(({ text, weight, lines }, index) => {
    write(to, text, { ...column, y: at, height: height * 0.3 }, { weight, colour: ink, lines, most: small });
    at += sizes[index].high + between;
  });
  return { width, height, items: to.items };
}

/** A conversation: the words in one large bubble, the code answers in another. */
function notice(job: Job, drawing: Drawing, words: Words, set: Setter, width: number, height: number, over = 0): Piece {
  const to: Set = { items: [], set, rtl: words.rtl };
  const colours = schemes[job.scheme];
  to.items.push({ kind: "shape", outline: box(-over, -over, width + over * 2, height + over * 2), colour: colours.ground });
  const margin = width * 0.075;
  const inner = width - margin * 2;
  const r = width * 0.07;
  const tail = width * 0.075;
  const [near, far] = words.rtl ? (["right", "left"] as const) : (["left", "right"] as const);
  const code = width * 0.5;
  const codeY = height - margin - tail - code;
  const high = codeY - margin * 1.35 - tail - margin;
  const balloon = bubble(margin, margin, inner, high, r, tail, far);
  to.items.push({ kind: "shape", outline: balloon, colour: colours.bubble });
  if (job.scheme === "paper") to.items.push({ kind: "rim", outline: balloon, colour: forest, width: width * 0.006 });
  const pad = width * 0.062;
  write(to, words.headline, { x: margin + pad, y: margin + pad * 1.1, width: inner - pad * 2, height: high - pad * 2 }, { weight: 800, colour: colours.onBubble, lines: 5, most: width * 0.21 });
  const codeX = words.rtl ? width - margin - code : margin;
  codeIn(to, drawing, codeX, codeY, code, { tail, side: near, rim: rimFor(job.scheme, drawing) });
  const gap = width * 0.05;
  const column = { x: words.rtl ? margin : codeX + code + gap, width: inner - code - gap };
  let bottom = codeY + code;
  if (job.number && words.number) bottom = write(to, inOnePiece(words.number), { ...column, y: codeY, height: code }, { weight: 800, colour: colours.ink, lines: 1, most: width * 0.046, fromBottom: true }) - width * 0.035;
  if (words.line) write(to, words.line, { ...column, y: codeY, height: bottom - codeY }, { weight: 400, colour: colours.ink, lines: 8, most: width * 0.058, fromBottom: true });
  return { width, height, items: to.items };
}

export const flap = 15;
const fold = "#6f8a7e";

function tent(job: Job, drawing: Drawing, words: Words, set: Setter): Page {
  const { width, height } = papers[job.paper];
  const side = (height - flap) / 3;
  const shown = wide(job, drawing, words, set, width, side);
  const lines: Item[] = [flap, flap + side, flap + side * 2].map((y) => ({ kind: "rim", outline: [0, 0, y, 1, width, y], colour: fold, width: 0.25, dash: [2, 2] }));
  return { width, height, placed: [{ piece: shown, x: 0, y: flap, turned: true }, { piece: shown, x: 0, y: flap + side }, { piece: { width, height, items: lines }, x: 0, y: 0 }] };
}

/** The size of one piece in millimetres. */
export function sizeOf(job: Job): { width: number; height: number } {
  const paper = papers[job.paper];
  switch (job.kind) {
    case "sticker":
      return { width: job.sticker, height: job.sticker * (job.cut === "bubble" ? 1.13 : 1) };
    case "notice":
      return job.half ? { width: job.paper === "A4" ? 148 : 139.7, height: job.paper === "A4" ? 210 : 215.9 } : paper;
    case "tent":
      return { width: paper.width, height: (paper.height - flap) / 3 };
    case "card":
      return { width: 85, height: 55 };
    default:
      return { width: job.strip, height: Math.max(24, Math.min(46, job.strip * 0.2)) };
  }
}

export function pieceOf(job: Job, drawing: Drawing, words: Words, set: Setter): Piece {
  const { width, height } = sizeOf(job);
  const over = job.bleed && !job.sheet ? 3 : 0;
  if (job.kind === "sticker") return (job.cut === "round" ? roundSticker : squareSticker)({ ...job, bleed: over > 0 }, drawing, words, set, width);
  if (job.kind === "notice") return notice(job, drawing, words, set, width, height, over);
  return wide(job, drawing, words, set, width, height, over);
}

/** How many go on a sheet, and where the first one goes. */
export function planSheet(job: Job): { columns: number; rows: number; left: number; top: number; gap: number } {
  const { width, height } = sizeOf(job);
  const paper = papers[job.paper];
  const edge = 8;
  const gap = job.kind === "sticker" ? 4 : 0;
  const count = (room: number, one: number) => Math.max(0, Math.floor((room - edge * 2 + gap) / (one + gap) + 1e-6));
  const columns = Math.max(1, count(paper.width, width));
  const rows = Math.max(1, count(paper.height, height));
  return { columns, rows, gap, left: (paper.width - columns * width - (columns - 1) * gap) / 2, top: (paper.height - rows * height - (rows - 1) * gap) / 2 };
}

/** A tent and a notice fill their paper already. */
export const canSheet = (job: Job): boolean => job.kind !== "tent" && job.kind !== "notice";

/** The outline somebody cuts along. */
const cutLine = (job: Job, rtl: boolean): Outline => {
  const { width, height } = sizeOf(job);
  if (job.kind !== "sticker" || job.cut === "square") return box(0, 0, width, job.kind === "sticker" ? width : height, job.kind === "sticker" ? width * 0.06 : 0);
  if (job.cut === "round") return circle(width / 2, width / 2, width / 2);
  return bubble(0, 0, width, width, width * 0.13, width * 0.13, rtl ? "right" : "left");
};

/** The finished sheet. */
export function layOut(job: Job, drawing: Drawing, words: Words, set: Setter): Page {
  if (job.kind === "tent") return tent(job, drawing, words, set);
  const piece = pieceOf(job, drawing, words, set);
  const { width, height } = piece;
  if (job.sheet && canSheet(job)) {
    const paper = papers[job.paper];
    const { columns, rows, left, top, gap } = planSheet(job);
    const marks: Piece = { width, height, items: [{ kind: "rim", outline: cutLine(job, words.rtl), colour: fold, width: 0.2, dash: [1.5, 1.5] }] };
    const placed = Array.from({ length: columns * rows }, (_, at) => ({ x: left + (at % columns) * (width + gap), y: top + Math.floor(at / columns) * (height + gap) })).flatMap((at) => [
      { piece, ...at },
      { piece: marks, ...at },
    ]);
    return { ...paper, placed };
  }
  const over = job.bleed ? 3 : 0;
  // A sticker in the shape of a bubble is cut along its outline; a thin line shows it when colour runs over.
  const line: Piece = { width, height, items: [{ kind: "rim", outline: cutLine(job, words.rtl), colour: "#e0218a", width: 0.15 }] };
  return {
    width: width + over * 2,
    height: height + over * 2,
    placed: [{ piece, x: over, y: over }, ...(over && job.kind === "sticker" && job.cut !== "square" ? [{ piece: line, x: over, y: over }] : [])],
    trim: over ? { x: over, y: over, width, height } : undefined,
  };
}

/** Width of the code on paper without its margin, the width of one square, and the smallest words, in millimetres. */
export function facts(piece: Piece): { code: number; square: number; words: number } {
  let code = 0;
  let square = 0;
  let words = Number.POSITIVE_INFINITY;
  for (const item of piece.items) {
    if (item.kind === "code") {
      square = item.size / item.drawing.size;
      code = square * item.drawing.code.size;
    } else if (item.kind === "words") words = Math.min(words, item.size);
  }
  return { code, square, words: Number.isFinite(words) ? words : 0 };
}

/** Widths of letters for the first picture, before the browser can measure them: a fair guess for this typeface. */
export const roughSetter: Setter = (text, weight) => {
  let width = 0;
  for (const sign of text) width += /[ilj.,:;!'|I]/.test(sign) ? 0.3 : /[mwMW@%]/.test(sign) ? 0.88 : /\s/.test(sign) ? 0.3 : /[A-Z\d]/.test(sign) ? 0.64 : /[\u2e80-\uffff]/.test(sign) ? 1 : 0.55;
  return { width: width * (weight === 800 ? 1.05 : 1), outline: [] };
};
