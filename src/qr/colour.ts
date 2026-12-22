/** Red, green and blue of a hex colour, 0 to 255; black when it is none. */
export function parseHex(hex: string): [number, number, number] {
  const digits = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(hex.trim())?.[1];
  if (!digits) return [0, 0, 0];
  const full = digits.length === 3 ? [...digits].map((digit) => digit + digit).join("") : digits;
  return [0, 2, 4].map((at) => Number.parseInt(full.slice(at, at + 2), 16)) as [number, number, number];
}
export const isHex = (value: string): boolean => /^#?(?:[0-9a-f]{3}|[0-9a-f]{6})$/i.test(value.trim());
/** The six digits a colour field wants. */
export const fullHex = (value: string): string => `#${parseHex(value).map((part) => part.toString(16).padStart(2, "0")).join("")}`;

/** Relative luminance after WCAG: 0 is black, 1 is white. */
export function shade(hex: string): number {
  const [r, g, b] = parseHex(hex).map((value) => {
    const share = value / 255;
    return share <= 0.03928 ? share / 12.92 : ((share + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrast(a: string, b: string): number {
  const [high, low] = [shade(a), shade(b)].sort((x, y) => y - x);
  return (high + 0.05) / (low + 0.05);
}

export const inkOn = (ground: string, dark = "#0d2e22"): string => (contrast(ground, dark) >= contrast(ground, "#ffffff") ? dark : "#ffffff");
