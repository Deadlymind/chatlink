"use client";
import { place, type Outline } from "@/qr/outline";
import { contours, inkOf } from "./contours";

/** A line of text at a font size of 1, standing on y = 0. */
export type Letters = { readonly outline: Outline; readonly width: number };
export type Weight = 400 | 800;
export type Setter = (text: string, weight: Weight) => Letters;

function newCanvas(width: number, height: number): { canvas: HTMLCanvasElement; pen: CanvasRenderingContext2D } {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const pen = canvas.getContext("2d", { willReadFrequently: true });
  if (!pen) throw new Error("This browser gives no canvas.");
  return { canvas, pen };
}

/** Draws a line of text large and follows the edges of what is there. */
function trace(text: string, em: number, style: string, tight: string, size: TextMetrics): Outline {
  const left = Math.ceil(Math.max(0, size.actualBoundingBoxLeft)) + 4;
  const up = Math.ceil(size.actualBoundingBoxAscent) + 4;
  const { canvas, pen } = newCanvas(left + Math.ceil(Math.max(size.width, size.actualBoundingBoxRight)) + 8, up + Math.ceil(Math.max(0, size.actualBoundingBoxDescent)) + 8);
  pen.font = style;
  pen.letterSpacing = tight;
  pen.textBaseline = "alphabetic";
  pen.fillText(text, left, up);
  const { data } = pen.getImageData(0, 0, canvas.width, canvas.height);
  const ink = inkOf(data, canvas.width, canvas.height, em * 0.045);
  return place(contours(ink, canvas.width, canvas.height), -left / em, -up / em, 1 / em);
}

let probe: CanvasRenderingContext2D | undefined;
const known = new Map<string, Letters>();

/**
 * Sets lines of text. The browser shapes them, so joined and stacked scripts come out
 * right. Line breaks are tried out with the widths alone; only the lines that stay are
 * traced. `em` is how many pixels the font size has while that happens.
 */
const setterAt =
  (family: string, em: number): Setter =>
  (text, weight) => {
    const style = `${weight} ${em}px ${family}`;
    const key = `${style}:${text}`;
    const hit = known.get(key);
    if (hit) return hit;
    const tight = weight === 800 ? `${-0.02 * em}px` : "0px";
    probe ??= newCanvas(1, 1).pen;
    probe.font = style;
    probe.letterSpacing = tight;
    const size = probe.measureText(text);
    let outline: Outline | undefined;
    const made: Letters = {
      width: size.width / em,
      get outline() {
        outline ??= trace(text, em, style, tight, size);
        return outline;
      },
    };
    known.set(key, made);
    if (known.size > 600) known.delete(known.keys().next().value as string);
    return made;
  };

/** The typeface of the page, with what the browser puts in for scripts it lacks. */
const face = (): string => getComputedStyle(document.documentElement).getPropertyValue("--type").trim() || "sans-serif";

/** "large" is fine enough for a word across an A4 sheet, "small" for the picture on screen. */
const sizes = { large: 180, small: 72 } as const;

/** Gives a setter for these words as soon as their typeface has been loaded. */
export async function lettersFor(words: readonly string[], size: keyof typeof sizes): Promise<Setter> {
  const text = words.join(" ") || "a";
  const family = face();
  const styles = [400, 800].map((weight) => `${weight} 100px ${family}`);
  if (!styles.every((style) => document.fonts.check(style, text))) {
    await Promise.all(styles.map((style) => document.fonts.load(style, text))).catch(() => undefined);
    // What was measured before stood in some other typeface.
    known.clear();
  }
  return setterAt(family, sizes[size]);
}
