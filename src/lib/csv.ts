import { latinDigits } from "./digits";

/** Tables as spreadsheets write them, in and out. */
export type Table = { head: string[]; rows: string[][] };

/** The text of a file. Spreadsheets write UTF-8, UTF-16 or, on older systems, one byte for each letter. */
export function textOf(file: ArrayBuffer): string {
  const bytes = new Uint8Array(file);
  if (bytes[0] === 0xff && bytes[1] === 0xfe) return new TextDecoder("utf-16le").decode(bytes);
  if (bytes[0] === 0xfe && bytes[1] === 0xff) return new TextDecoder("utf-16be").decode(bytes);
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder("windows-1252").decode(bytes);
  }
}

const separators = [",", ";", "\t", "|"] as const;

/** The sign that splits the first lines most evenly, not counting what is inside quotes. */
export function separatorOf(text: string): string {
  const counts = separators.map((sign) => {
    const perLine: number[] = [];
    let quoted = false;
    let count = 0;
    for (const letter of text.slice(0, 20_000)) {
      if (letter === '"') quoted = !quoted;
      else if (!quoted && letter === sign) count += 1;
      else if (!quoted && letter === "\n") {
        perLine.push(count);
        count = 0;
        if (perLine.length === 20) break;
      }
    }
    if (perLine.length < 20 && count) perLine.push(count);
    const first = perLine[0] ?? 0;
    return first ? first * (perLine.filter((each) => each === first).length / perLine.length) : 0;
  });
  const best = Math.max(...counts);
  return best > 0 ? separators[counts.indexOf(best)] : ",";
}

/** `open` is the line of a quotation mark that never ends, counted from 1, or 0. */
export function parseTable(source: string): { cells: string[][]; open: number } {
  const text = source.replace(/^\uFEFF/, "");
  const separator = separatorOf(text);
  const cells: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  let line = 1;
  let opened = 0;
  const endCell = () => {
    row.push(cell);
    cell = "";
  };
  const endRow = () => {
    endCell();
    if (row.some((each) => each.trim())) cells.push(row);
    row = [];
  };
  for (let at = 0; at < text.length; at += 1) {
    const letter = text[at];
    if (letter === "\n") line += 1;
    if (quoted) {
      if (letter !== '"') cell += letter;
      else if (text[at + 1] === '"') {
        cell += '"';
        at += 1;
      } else quoted = false;
    } else if (letter === '"' && !cell.trim()) {
      cell = "";
      quoted = true;
      opened = line;
    } else if (letter === separator) endCell();
    else if (letter === "\n") endRow();
    else if (letter !== "\r" || text[at + 1] !== "\n") cell += letter === "\r" ? " " : letter;
  }
  endRow();
  return { cells, open: quoted ? opened : 0 };
}

const looksLikeData = (cell: string) => /^(?:https?:\/\/|www\.|[+(]{0,2}\d[\d\s()./-]{4,}$|[^\s@]+@[^\s@]+\.)/i.test(latinDigits(cell).trim());

/** A, B … Z, AA, as spreadsheets name their columns. */
export function letterOf(at: number): string {
  let name = "";
  for (let rest = at + 1; rest > 0; rest = Math.floor((rest - 1) / 26)) name = String.fromCharCode(65 + ((rest - 1) % 26)) + name;
  return name;
}

/** Takes the first row as headings unless it looks like data itself, and makes every row equally long. The apostrophe of `safeCell` goes again. */
export function tableOf(cells: readonly (readonly string[])[]): Table {
  const filled = cells.filter((row) => row.some((cell) => cell.trim()));
  if (!filled.length) return { head: [], rows: [] };
  const width = filled.reduce((most, row) => Math.max(most, row.length), 0);
  const even = filled.map((row) => Array.from({ length: width }, (_, at) => (row[at] ?? "").trim().replace(/^'(?=[=+\-@])/, "")));
  const named = !even[0].some(looksLikeData) && even[0].some(Boolean) && (even.length > 1 || /phone|number|tel|mobile|whatsapp/i.test(even[0].join(" ")));
  const names = new Map<string, number>();
  // Two columns with the same name could not be told apart in a message.
  const head = (named ? even[0].map((name, at) => name || letterOf(at)) : Array.from({ length: width }, (_, at) => letterOf(at))).map((name) => {
    const count = (names.get(name.toLowerCase()) ?? 0) + 1;
    names.set(name.toLowerCase(), count);
    return count > 1 ? `${name} ${count}` : name;
  });
  return { head, rows: named ? even.slice(1) : even };
}

/**
 * A cell that starts with = + - or @ is a formula for a spreadsheet, whoever wrote it. An apostrophe
 * in front makes it text again. A phone number may keep its plus: digits calculate nothing.
 */
export function safeCell(value: string | number): string {
  const text = String(value);
  if (/^\+[\d\s()-]+$/.test(text)) return text;
  return /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
}

/** With a mark at the start that tells spreadsheets about UTF-8, so that é and 👋 survive. */
export function toCsv(head: readonly string[], rows: readonly (readonly (string | number)[])[]): string {
  return `\uFEFF${[head, ...rows].map((row) => row.map((cell) => `"${safeCell(cell).replaceAll('"', '""')}"`).join(",")).join("\r\n")}\r\n`;
}
