import { type Drawing, isPlain, markup, pathData } from "@/qr/draw";
import type { Outline } from "@/qr/outline";
import type { Weight } from "./letters";

/**
 * Sheets of paper in millimetres, before they become an SVG, a PDF or a picture on screen.
 * A piece that is on a sheet twelve times is described once and placed twelve times.
 */
export type Item =
  | { kind: "shape"; outline: Outline; colour: string }
  | { kind: "rim"; outline: Outline; colour: string; width: number; dash?: readonly number[] }
  /** Words stay words until the file is made; then their letters become outlines, so that no font is needed. */
  | { kind: "words"; text: string; x: number; y: number; size: number; weight: Weight; colour: string }
  | { kind: "code"; drawing: Drawing; x: number; y: number; size: number };

export type Piece = { width: number; height: number; items: Item[] };
export type Placed = { piece: Piece; x: number; y: number; /** Upside down, for the back of a table tent. */ turned?: boolean };
export type Page = {
  width: number;
  height: number;
  placed: Placed[];
  /** Where the printer cuts, when the colour runs over that line. */
  trim?: { x: number; y: number; width: number; height: number };
};

export const short = (value: number): string => String(Math.round(value * 1000) / 1000);
const escape = (text: string) => text.replace(/[&<>"]/g, (sign) => `&#${sign.charCodeAt(0)};`);

export type Drawn = (text: string, weight: Weight) => Outline;

function itemMarkup(item: Item, id: string, drawn: Drawn | null): string {
  switch (item.kind) {
    case "shape":
      return `<path fill="${item.colour}" d="${pathData(item.outline)}"/>`;
    case "rim":
      return `<path fill="none" stroke="${item.colour}" stroke-width="${short(item.width)}"${item.dash ? ` stroke-dasharray="${item.dash.join(" ")}"` : ""} d="${pathData(item.outline)}"/>`;
    case "words": {
      const at = `translate(${short(item.x)} ${short(item.y)}) scale(${short(item.size)})`;
      if (drawn) return `<path fill="${item.colour}" transform="${at}" d="${pathData(drawn(item.text, item.weight))}"/>`;
      // On screen the browser sets the words itself. Ten units to the letter, because some refuse fonts of one pixel.
      return `<text transform="translate(${short(item.x)} ${short(item.y)}) scale(${short(item.size / 10)})" font-size="10" font-weight="${item.weight}"${item.weight === 800 ? ' letter-spacing="-0.2"' : ""} fill="${item.colour}" style="font-family:var(--type)" direction="ltr" unicode-bidi="plaintext">${escape(item.text)}</text>`;
    }
    default: {
      const { look, size } = item.drawing;
      return `<g transform="translate(${short(item.x)} ${short(item.y)}) scale(${Math.round((item.size / size) * 1e6) / 1e6})"${isPlain(look) ? ' shape-rendering="crispEdges"' : ""}>${markup(item.drawing, id)}</g>`;
    }
  }
}

/** What goes inside an svg element of `width` by `height` units. */
export function pageMarkup(page: Page, id: string, drawn: Drawn | null = null): string {
  const names = new Map<Piece, string>();
  let defs = "";
  let body = "";
  for (const { piece, x, y, turned } of page.placed) {
    let name = names.get(piece);
    if (!name) {
      name = `${id}-${names.size + 1}`;
      names.set(piece, name);
      defs += `<g id="${name}">${piece.items.map((item) => itemMarkup(item, `${name}-code`, drawn)).join("")}</g>`;
    }
    body += `<use href="#${name}" transform="translate(${short(turned ? x + piece.width : x)} ${short(turned ? y + piece.height : y)})${turned ? " scale(-1)" : ""}"/>`;
  }
  return `<defs>${defs}</defs>${body}`;
}

export function pageToSvg(page: Page, title: string, drawn: Drawn): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${short(page.width)} ${short(page.height)}" width="${short(page.width)}mm" height="${short(page.height)}mm"><title>${escape(title)}</title>${pageMarkup(page, "p", drawn)}</svg>\n`;
}
