import { locale, t } from "@/i18n";
import QRCode from "qrcode";

export type ErrorLevel = "L" | "M" | "Q" | "H";

export type QrOptions = {
  foreground: string;
  background: string;
  /** Quiet zone in modules. 4 is the spec recommendation. */
  margin: number;
  errorCorrection: ErrorLevel;
  /** Rounded modules for a softer look. */
  rounded?: boolean;
};

export const DEFAULT_QR_OPTIONS: QrOptions = {
  foreground: "#0b141a",
  background: "#ffffff",
  margin: 4,
  errorCorrection: "M",
  rounded: false,
};

export type QrMatrix = { size: number; isDark: (row: number, col: number) => boolean };

/** Synchronously compute the QR module matrix. Returns null for empty input or overflow. */
export function createMatrix(text: string, level: ErrorLevel): QrMatrix | null {
  if (!text) return null;
  try {
    const qr = QRCode.create(text, { errorCorrectionLevel: level });
    const { size, data } = qr.modules;
    return { size, isDark: (r, c) => data[r * size + c] === 1 };
  } catch {
    return null;
  }
}

function escapeAttr(value: string) {
  return value.replace(/[&<>"']/g, (ch) => `&#${ch.charCodeAt(0)};`);
}

/** Build the path data for dark modules (one path keeps the SVG small). */
export function modulesPath(matrix: QrMatrix, margin: number, rounded = false): string {
  const parts: string[] = [];
  for (let r = 0; r < matrix.size; r++) {
    for (let c = 0; c < matrix.size; c++) {
      if (!matrix.isDark(r, c)) continue;
      const x = c + margin;
      const y = r + margin;
      if (rounded) {
        // circle-ish dot via two arcs, radius 0.5
        parts.push(`M${x + 0.5} ${y}a.5 .5 0 1 1 0 1a.5 .5 0 1 1 0-1z`);
      } else {
        parts.push(`M${x} ${y}h1v1h-1z`);
      }
    }
  }
  return parts.join("");
}

/** A standalone SVG document string, suitable for download or inline embedding. */
export function toSvgString(text: string, opts: QrOptions, pixelSize = 512): string | null {
  const matrix = createMatrix(text, opts.errorCorrection);
  if (!matrix) return null;
  const total = matrix.size + opts.margin * 2;
  const path = modulesPath(matrix, opts.margin, opts.rounded);
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" lang="${escapeAttr(locale())}" viewBox="0 0 ${total} ${total}" width="${pixelSize}" height="${pixelSize}" shape-rendering="${opts.rounded ? "geometricPrecision" : "crispEdges"}">` +
    `<title>${escapeAttr(t("QR code for the WhatsApp link"))}</title>` +
    `<rect width="${total}" height="${total}" fill="${escapeAttr(opts.background)}"/>` +
    `<path d="${path}" fill="${escapeAttr(opts.foreground)}"/>` +
    `</svg>`
  );
}

/** Render to a PNG Blob in the browser at an exact pixel size. */
export async function toPngBlob(text: string, opts: QrOptions, pixelSize: number): Promise<Blob | null> {
  const svg = toSvgString(text, opts, pixelSize);
  if (!svg) return null;
  const img = new Image();
  const url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
  try {
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error(t("Could not render QR code")));
      img.src = url;
    });
    const canvas = document.createElement("canvas");
    canvas.width = pixelSize;
    canvas.height = pixelSize;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(img, 0, 0, pixelSize, pixelSize);
    return await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** Relative luminance contrast check so users don't export unscannable codes. */
export function contrastRatio(a: string, b: string): number {
  const lum = (hex: string) => {
    const m = hex.replace("#", "").match(/^([0-9a-f]{6}|[0-9a-f]{3})$/i);
    if (!m) return 0;
    const full = m[1].length === 3 ? m[1].split("").map((ch) => ch + ch).join("") : m[1];
    const [r, g, bl] = [0, 2, 4].map((i) => {
      const v = parseInt(full.slice(i, i + 2), 16) / 255;
      return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
  };
  const l1 = lum(a);
  const l2 = lum(b);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}
