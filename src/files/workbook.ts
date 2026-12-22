import { unzip } from "./zip";

/** Reads the sheets of Excel and OpenDocument files, as far as a list of contacts needs it: values, no formulas, no looks. */
export type Sheet = { name: string; cells: string[][] };
export class NotReadable extends Error {}

/** More is cut off; the page says so. */
const mostRows = 20_000;
const mostColumns = 200;

const signs: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };
const plain = (text: string) =>
  text.replace(/&(?:#x([0-9a-f]+)|#(\d+)|(\w+));/gi, (all, hex?: string, number?: string, name?: string) => {
    if (name) return signs[name] ?? all;
    const code = Number.parseInt(hex ?? number ?? "", hex ? 16 : 10);
    return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : "";
  });
const attribute = (tag: string, name: string) => {
  const found = new RegExp(`\\s(?:[\\w-]+:)?${name}="([^"]*)"`).exec(tag)?.[1];
  return found === undefined ? undefined : plain(found);
};
/** Long numbers without the exponent: phone numbers are often stored as numbers. */
const wholeNumber = (text: string) => {
  const value = Number(text);
  if (!text.trim() || !Number.isFinite(value)) return text;
  return Number.isInteger(value) && Math.abs(value) < 1e21 ? BigInt(value).toString() : String(value);
};

/** "BC12" stands in column 54, counted from 0. */
const columnOf = (place: string) => [.../^[A-Z]+/.exec(place)?.[0] ?? ""].reduce((sum, letter) => sum * 26 + letter.charCodeAt(0) - 64, 0) - 1;

/** All texts of a rich text, without the reading aids of Japanese names. */
const textIn = (xml: string) => [...xml.replace(/<(?:\w+:)?rPh\b[\s\S]*?<\/(?:\w+:)?rPh>/g, "").matchAll(/<(?:\w+:)?t\b[^>]*?(?:\/>|>([\s\S]*?)<\/(?:\w+:)?t>)/g)].map(([, text]) => plain(text ?? "")).join("");

/** Formats of numbers that mean a day. */
function dayFormats(styles: string): Set<number> {
  const own = new Set([...styles.matchAll(/<(?:\w+:)?numFmt\b[^>]*>/g)].flatMap(([tag]) => (/[ymdhs]/i.test((attribute(tag, "formatCode") ?? "").replace(/"[^"]*"|\[[^\]]*\]|\\./g, "")) ? [Number(attribute(tag, "numFmtId"))] : [])));
  const isDay = (id: number) => (id >= 14 && id <= 22) || (id >= 27 && id <= 36) || (id >= 45 && id <= 47) || (id >= 50 && id <= 58) || own.has(id);
  const list = /<(?:\w+:)?cellXfs\b[\s\S]*?<\/(?:\w+:)?cellXfs>/.exec(styles)?.[0] ?? "";
  return new Set([...list.matchAll(/<(?:\w+:)?xf\b[^>]*>/g)].flatMap(([tag], at) => (isDay(Number(attribute(tag, "numFmtId"))) ? [at] : [])));
}
/** Days since the end of 1899, as Excel counts them. */
const dayText = (serial: number, since1904: boolean) => {
  const day = new Date(Date.UTC(1899, 11, 30) + Math.round((serial + (since1904 ? 1462 : 0)) * 86_400_000));
  const text = day.toISOString();
  return serial % 1 === 0 ? text.slice(0, 10) : serial < 1 ? text.slice(11, 16) : `${text.slice(0, 10)} ${text.slice(11, 16)}`;
};

async function excel(parts: Map<string, () => Promise<string>>): Promise<Sheet[]> {
  const read = async (name: string) => (await parts.get(name)?.()) ?? "";
  const book = await read("xl/workbook.xml");
  const targets = new Map([...(await read("xl/_rels/workbook.xml.rels")).matchAll(/<(?:\w+:)?Relationship\b[^>]*>/g)].map(([tag]) => [attribute(tag, "Id") ?? "", attribute(tag, "Target") ?? ""]));
  const shared = [...(await read("xl/sharedStrings.xml")).matchAll(/<(?:\w+:)?si\b[^>]*?(?:\/>|>([\s\S]*?)<\/(?:\w+:)?si>)/g)].map(([, inner]) => textIn(inner ?? ""));
  const days = dayFormats(await read("xl/styles.xml"));
  const since1904 = /date1904="(?:1|true)"/.test(book);
  const sheets: Sheet[] = [];
  for (const [tag] of book.matchAll(/<(?:\w+:)?sheet\b[^>]*>/g)) {
    if (attribute(tag, "state")?.includes("idden")) continue;
    const target = targets.get(attribute(tag, "id") ?? "") ?? "";
    const xml = await read(target.startsWith("/") ? target.slice(1) : `xl/${target}`);
    const cells: string[][] = [];
    for (const [, head, body = ""] of xml.matchAll(/<(?:\w+:)?row\b([^>]*?)(?:\/>|>([\s\S]*?)<\/(?:\w+:)?row>)/g)) {
      const row: string[] = [];
      for (const [, cell, inner = ""] of body.matchAll(/<(?:\w+:)?c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/(?:\w+:)?c>)/g)) {
        const place = attribute(cell, "r");
        const column = place ? columnOf(place) : row.length;
        if (column >= mostColumns) continue;
        const type = attribute(cell, "t") ?? "n";
        const value = plain(/<(?:\w+:)?v\b[^>]*>([\s\S]*?)<\/(?:\w+:)?v>/.exec(inner)?.[1] ?? "");
        let text = value;
        if (type === "s") text = shared[Number(value)] ?? "";
        else if (type === "inlineStr") text = textIn(inner);
        else if (type === "b") text = value === "1" ? "TRUE" : "FALSE";
        else if (type === "n" && value) text = days.has(Number(attribute(cell, "s"))) ? dayText(Number(value), since1904) : wholeNumber(value);
        while (row.length < column) row.push("");
        row[column] = text;
      }
      const at = Number(attribute(head, "r") ?? cells.length + 1) - 1;
      if (at >= mostRows) break;
      while (cells.length < at) cells.push([]);
      cells[at] = row;
    }
    sheets.push({ name: attribute(tag, "name") ?? "", cells });
  }
  return sheets;
}

async function openDocument(parts: Map<string, () => Promise<string>>): Promise<Sheet[]> {
  const xml = (await parts.get("content.xml")?.()) ?? "";
  return [...xml.matchAll(/<table:table\b([^>]*)>([\s\S]*?)<\/table:table>/g)].map(([, head, body]) => {
    const cells: string[][] = [];
    for (const [, rowHead, inner = ""] of body.matchAll(/<table:table-row\b([^>]*?)(?:\/>|>([\s\S]*?)<\/table:table-row>)/g)) {
      const row: string[] = [];
      for (const [, cell, content = ""] of inner.matchAll(/<table:(?:covered-)?table-cell\b([^>]*?)(?:\/>|>([\s\S]*?)<\/table:(?:covered-)?table-cell>)/g)) {
        const type = attribute(cell, "value-type");
        const text =
          type === "float"
            ? wholeNumber(attribute(cell, "value") ?? "")
            : [...content.replace(/<office:annotation\b[\s\S]*?<\/office:annotation>/g, "").matchAll(/<text:p\b[^>]*?(?:\/>|>([\s\S]*?)<\/text:p>)/g)]
                .map(([, line]) => plain((line ?? "").replace(/<text:s\b[^>]*?(?:text:c="(\d+)")?[^>]*\/>/g, (_, count?: string) => " ".repeat(Number(count ?? 1))).replace(/<text:line-break\s*\/>/g, "\n").replace(/<text:tab\s*\/>/g, "\t").replace(/<[^>]+>/g, "")))
                .join("\n");
        // Empty cells at the end of a row are written as one that repeats a thousand times.
        const times = Math.min(Number(attribute(cell, "number-columns-repeated") ?? 1), text ? mostColumns : 40);
        for (let time = 0; time < times && row.length < mostColumns; time += 1) row.push(text);
      }
      while (row.length && !row[row.length - 1]) row.pop();
      const times = Math.min(Number(attribute(rowHead, "number-rows-repeated") ?? 1), row.length ? mostRows : 1);
      for (let time = 0; time < times && cells.length < mostRows; time += 1) cells.push([...row]);
    }
    return { name: attribute(head, "name") ?? "", cells };
  });
}

/** The sheets that have something in them. Throws NotReadable for anything that is no workbook. */
export async function readWorkbook(file: ArrayBuffer): Promise<Sheet[]> {
  const parts = unzip(file);
  if (!parts) throw new NotReadable();
  const sheets = parts.has("xl/workbook.xml") ? await excel(parts) : parts.has("content.xml") ? await openDocument(parts) : [];
  const filled = sheets.filter(({ cells }) => cells.some((row) => row.some((cell) => cell.trim())));
  if (!filled.length) throw new NotReadable();
  return filled;
}
