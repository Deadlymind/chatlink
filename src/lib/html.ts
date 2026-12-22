import { contrast } from "@/qr/colour";

/** For text and attributes in code that people paste into their own pages. */
export const escapeHtml = (value: string): string => value.replace(/[&<>"']/g, (sign) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[sign] ?? sign);

/** Only colours get into generated styles. */
export const safeColor = (value: string, fallback: string): string => (/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(value) ? value : fallback);

/** Only web addresses get into generated links. "santos.example" is written without https by most people. */
export function safeUrl(value: string): string | null {
  const text = value.trim();
  if (!text) return null;
  try {
    const url = new URL(/^[a-z][a-z\d+.-]*:/i.test(text) && !/^[^/:]+:\d/.test(text) ? text : `https://${text}`);
    return (url.protocol === "http:" || url.protocol === "https:") && /\./.test(url.hostname) ? url.toString() : null;
  } catch {
    return null;
  }
}

export const isEmail = (value: string): boolean => /^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/.test(value.trim());

/** Black or white, whichever is easier to read on a colour. */
export const readableOn = (ground: string, dark = "#0b141a"): string => (contrast(ground, dark) >= contrast(ground, "#ffffff") ? dark : "#ffffff");

/** Darkens or lightens a colour until text in it can be read on the ground. */
export function readableAs(colour: string, ground: string): string {
  if (contrast(colour, ground) >= 4.5) return colour;
  return readableOn(ground);
}

/** The first letters of the first and the last word; whole signs, so that an emoji stays one. */
export function initials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  const first = (word: string | undefined) => (word ? (Array.from(word)[0] ?? "") : "");
  return (first(words[0]) + (words.length > 1 ? first(words[words.length - 1]) : "")).toUpperCase() || "?";
}

/** A speech bubble with a handset, drawn for this app. */
export const chatIcon =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z"/><path d="M8.5 10.5c.5 2 2.5 4 4.5 4.5l1.2-1.2c.3-.3.7-.3 1 0l1.3 1.3c.3.3.3.8 0 1.1-.8.8-2 1.2-3.1.8C10.8 16 8 13.2 7 10.6c-.4-1.1 0-2.3.8-3.1.3-.3.8-.3 1.1 0l1.3 1.3c.3.3.3.7 0 1z"/></svg>';
