/** The address in front of every link. */
export const address = "https://wa.me/";

/** Half an emoji is left over when a text is cut in its middle. No browser can put that into a link. */
const whole = (text: string) => (/[\ud800-\udfff]/.test(text) ? Array.from(text, (sign) => (/^[\ud800-\udfff]$/.test(sign) ? "" : sign)).join("") : text);

/** One kind of line break, and no blank end. What stands inside is left as it was typed. */
export const tidyMessage = (message: string): string => whole(message).replace(/\r\n?/g, "\n").replace(/\s+$/u, "");

const percent = (sign: string) => `%${sign.charCodeAt(0).toString(16).toUpperCase().padStart(2, "0")}`;

/**
 * The words as they stand in the link. encodeURIComponent leaves ' ( ) * as they are, which breaks
 * links in Markdown and in HTML with single quotes. And a full stop or an exclamation mark at the very
 * end is cut off by every program that turns text into links, so the last ones are written in code too.
 */
export const encodeWords = (message: string): string =>
  encodeURIComponent(tidyMessage(message))
    .replace(/['()*]/g, percent)
    .replace(/[.!~_-]+$/, (end) => Array.from(end, percent).join(""));

/** The three pieces a link consists of; joined they are the link. */
export type LinkParts = { address: string; number: string; words: string };

export function linkParts(digits: string, message = ""): LinkParts {
  const words = encodeWords(message);
  return { address, number: digits.replace(/\D/g, ""), words: words && `?text=${words}` };
}

export function buildWaLink(digits: string, message = ""): string {
  const { number, words } = linkParts(digits, message);
  return address + number + words;
}
