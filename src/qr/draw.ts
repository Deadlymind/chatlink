import { type Code, damage, encode, type Level, levels, role } from "./encode";
import { contrast, shade } from "./colour";
import { box, bubble, follow, type ModuleShape, type Outline, place, trace } from "./outline";

/** How a code looks. The content comes separately, because every tool keeps this and changes that. */
export type QrLook = {
  /** "parts" gives the address, the number and the words of a chat link a colour each, "one" uses the foreground for all. */
  colours: "parts" | "one";
  foreground: string;
  background: string;
  /** Empty border in modules. The standard asks for four. */
  margin: number;
  level: Level;
  shape: ModuleShape;
  /** A small speech bubble in the middle, so that people see what the code is for. */
  bubble: boolean;
};
export const defaultLook: QrLook = { colours: "parts", foreground: "#0d2e22", background: "#ffffff", margin: 4, level: "M", shape: "square", bubble: false };

export type Part = "address" | "number" | "words";
/** Dark enough on white for every scanner, and still the colours of the three pieces of a link. */
export const partInks: Record<Part, string> = { address: "#007a53", number: "#0d2e22", words: "#8f5f00" };

/** Where the three pieces stand in a link of this app. */
export function partRanges(content: string): Record<Part, [number, number]> | null {
  const [, address, number, words] = /^(https:\/\/wa\.me\/)(\d*)(\?text=[^]*)?$/.exec(content) ?? [];
  if (!address) return null;
  const from = address.length + number.length;
  return { address: [0, address.length], number: [address.length, from], words: [from, from + (words ?? "").length] };
}

export type Drawing = {
  code: Code;
  look: QrLook;
  /** Along one side with the margin, in modules. */
  size: number;
  /** All dark parts. */
  ink: Outline;
  /** The squares that carry each piece of the link: whole squares, to be cut to the shape of the ink. */
  squares: Record<Part, Outline> | null;
  /** From which letter to which each piece goes. */
  ranges: Record<Part, [number, number]> | null;
  /** The level that was really used: a bubble in the middle may need more repair than chosen. */
  level: Level;
};

/** A square in the middle whose modules make room for the bubble. Its corners stay with the code. */
const hole = (code: Code) => {
  const wide = Math.max(5, Math.round((code.size * 0.24 - 1) / 2) * 2 + 1);
  const from = (code.size - wide) / 2;
  const inside = (x: number, y: number) => x >= from && x < from + wide && y >= from && y < from + wide;
  return { from, wide, inside };
};

/** Not more than half of what the code can repair: the rest belongs to dirt and bad light. */
const safe = (code: Code) => {
  const { worst, repairs } = damage(code, hole(code).inside);
  return worst <= repairs / 2;
};

function eyes(size: number, shape: ModuleShape): Outline {
  const [outer, inner, dot] = shape === "square" ? [0, 0, 0] : shape === "joined" ? [2, 1.2, 0.9] : [3.5, 2.5, 1.5];
  return [
    [0, 0],
    [size - 7, 0],
    [0, size - 7],
  ].flatMap(([x, y]) => [...box(x, y, 7, 7, outer), ...box(x + 1, y + 1, 5, 5, inner, true), ...box(x + 2, y + 2, 3, 3, dot)]);
}

/** Draws the code, or gives null when there is too much in it for any size. */
export function drawQr(content: string, look: QrLook): Drawing | null {
  if (!content) return null;
  let code = encode(content, look.level);
  let level = look.level;
  if (code && look.bubble) {
    for (const next of levels.slice(levels.indexOf(look.level))) {
      const trial = encode(content, next);
      if (!trial) break;
      code = trial;
      level = next;
      if (safe(trial)) break;
    }
  }
  if (!code) return null;
  const { size, dark, role: roles } = code;
  const gap = look.bubble ? hole(code) : null;
  const on = (x: number, y: number) => x >= 0 && y >= 0 && x < size && y < size && dark[y * size + x] === 1 && roles[y * size + x] !== role.finder && !gap?.inside(x, y);
  const ink: Outline = [...trace({ size, dark: on }, look.shape), ...eyes(size, look.shape)];
  if (gap) {
    // The bubble of the app's own mark: an outline as thick as a module, with its tail.
    const at = gap.from + 0.8;
    const wide = gap.wide - 1.6;
    const high = wide * 0.8;
    const r = wide * 0.26;
    ink.push(...bubble(at, at, wide, high, r, wide * 0.24), ...box(at + 1, at + 1, wide - 2, high - 2, Math.max(0, r - 1), true));
  }
  const ranges = partRanges(content);
  const squaresOf = ([from, to]: [number, number]): Outline => {
    const carries = (x: number, y: number) => {
      if (x < 0 || y < 0 || x >= size || y >= size || gap?.inside(x, y)) return false;
      const letter = code.letter[y * size + x];
      return dark[y * size + x] === 1 && letter >= from && letter < to;
    };
    return place(trace({ size, dark: carries }, "square"), look.margin, look.margin);
  };
  return {
    code,
    look,
    size: size + look.margin * 2,
    ink: place(ink, look.margin, look.margin),
    ranges,
    squares: ranges && { address: squaresOf(ranges.address), number: squaresOf(ranges.number), words: squaresOf(ranges.words) },
    level,
  };
}

/** The colours of a drawing: what everything is painted with first, and what goes on top of it. */
export function inksOf({ look, squares }: Drawing): { base: string; tints: { colour: string; squares: Outline }[] } {
  if (look.colours === "one" || !squares) return { base: look.colours === "one" ? look.foreground : partInks.number, tints: [] };
  return { base: partInks.number, tints: (["address", "words"] as const).map((part) => ({ colour: partInks[part], squares: squares[part] })).filter((tint) => tint.squares.length) };
}
/** Plain squares cover the squares below them exactly; every other shape has to cut them first. */
export const isPlain = (look: QrLook): boolean => look.shape === "square" && !look.bubble;

const short = (value: number) => String(Math.round(value * 1000) / 1000);
/** An outline as the d attribute of a path. */
export function pathData(outline: Outline): string {
  let out = "";
  follow(outline, {
    move: (x, y) => (out += `M${short(x)} ${short(y)}`),
    line: (x, y) => (out += `L${short(x)} ${short(y)}`),
    // A quarter circle runs clockwise when the corner lies to the left of its way.
    round: (cx, cy, x, y, fromX, fromY) => {
      const turn = (cx - fromX) * (y - fromY) - (cy - fromY) * (x - fromX);
      const r = Math.max(Math.abs(x - fromX), Math.abs(y - fromY));
      out += `A${short(r)} ${short(r)} 0 0 ${turn > 0 ? 1 : 0} ${short(x)} ${short(y)}`;
    },
    close: () => (out += "Z"),
  });
  return out;
}

const quote = (text: string) => text.replace(/[&<>"']/g, (sign) => `&#${sign.charCodeAt(0)};`);
/** What stands inside an svg element of `size` by `size` units. `id` has to be the only one of its kind in the page. */
export function markup(drawing: Drawing, id: string): string {
  const { look, size, ink } = drawing;
  const { base, tints } = inksOf(drawing);
  const cut = tints.length > 0 && !isPlain(look);
  const ground = `<rect width="${size}" height="${size}" fill="${look.background}"/>`;
  const over = tints.map((tint) => `<path fill="${tint.colour}"${cut ? ` clip-path="url(#${id})"` : ""} d="${pathData(tint.squares)}"/>`).join("");
  return `${ground}${cut ? `<clipPath id="${id}"><use href="#${id}-ink"/></clipPath>` : ""}<path${cut ? ` id="${id}-ink"` : ""} fill="${base}" d="${pathData(ink)}"/>${over}`;
}
/** A picture file of its own; it needs nothing from this site. */
export function toSvg(drawing: Drawing, width: number, title: string): string {
  const { look, size } = drawing;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" width="${width}" height="${width}" shape-rendering="${isPlain(look) ? "crispEdges" : "geometricPrecision"}"><title>${quote(title)}</title>${markup(drawing, "code")}</svg>\n`;
}

/** Paints the code on a canvas. Squares are laid on whole pixels, so that no edge comes out grey. */
export function paint(pen: CanvasRenderingContext2D, drawing: Drawing, width: number): void {
  const { code, look, size, ink, ranges } = drawing;
  const { base, tints } = inksOf(drawing);
  const scale = width / size;
  pen.fillStyle = look.background;
  pen.fillRect(0, 0, width, width);
  if (!isPlain(look)) {
    const shape = new Path2D(pathData(ink));
    pen.save();
    pen.scale(scale, scale);
    pen.fillStyle = base;
    pen.fill(shape);
    pen.clip(shape);
    for (const tint of tints) {
      pen.fillStyle = tint.colour;
      pen.fill(new Path2D(pathData(tint.squares)));
    }
    pen.restore();
    return;
  }
  const colourOf = (at: number): string => {
    const letter = code.letter[at];
    if (!ranges || !tints.length || letter < 0) return base;
    return letter < ranges.address[1] ? partInks.address : letter >= ranges.words[0] ? partInks.words : base;
  };
  const edge = (at: number) => Math.round((at + look.margin) * scale);
  for (let y = 0; y < code.size; y += 1) {
    for (let x = 0; x < code.size; x += 1) {
      const row = y * code.size;
      if (!code.dark[row + x]) continue;
      const start = x;
      const colour = colourOf(row + x);
      while (x + 1 < code.size && code.dark[row + x + 1] && colourOf(row + x + 1) === colour) x += 1;
      pen.fillStyle = colour;
      pen.fillRect(edge(start), edge(y), edge(x + 1) - edge(start), edge(y + 1) - edge(y));
    }
  }
}

export type Doubt = "contrast" | "inverted" | "margin" | "dense";
/** What could keep a phone from reading the code. */
export function doubtsAbout(drawing: Drawing): Doubt[] {
  const { look, code } = drawing;
  const { base, tints } = inksOf(drawing);
  const inks = [base, ...tints.map((tint) => tint.colour)];
  const out: Doubt[] = [];
  if (inks.some((ink) => contrast(ink, look.background) < 3)) out.push("contrast");
  else if (inks.some((ink) => shade(ink) > shade(look.background))) out.push("inverted");
  if (look.margin < 2) out.push("margin");
  if (code.version > 14) out.push("dense");
  return out;
}
