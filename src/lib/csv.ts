import Papa from "papaparse";

/**
 * Prevent CSV/formula injection when the file is opened in Excel/Sheets:
 * cells starting with = + - @ (or tab/CR) are prefixed with a single quote.
 * Phone numbers starting with "+" are kept readable by quoting rather than altering
 * only when they are purely numeric.
 */
export function safeCell(value: unknown): string {
  const s = value == null ? "" : String(value);
  if (/^\+[\d\s()-]+$/.test(s)) return s; // "+44 20 ..." is a phone number, not a formula
  if (/^[=+\-@\t\r]/.test(s)) return `'${s}`;
  return s;
}

export function toCsv(headers: string[], rows: unknown[][]): string {
  // BOM so Excel opens UTF-8 (emoji, accents) correctly.
  return (
    "﻿" +
    Papa.unparse(
      { fields: headers, data: rows.map((r) => r.map(safeCell)) },
      { quotes: true, newline: "\r\n" },
    )
  );
}

export type CsvParseResult = {
  headers: string[];
  rows: Record<string, string>[];
  errors: string[];
};

export function parseCsv(text: string): CsvParseResult {
  const result = Papa.parse<Record<string, string>>(text.replace(/^﻿/, ""), {
    header: true,
    skipEmptyLines: "greedy",
    transformHeader: (h) => h.trim(),
  });
  return {
    headers: result.meta.fields ?? [],
    rows: result.data,
    // A one-column file has no delimiter to detect; that is not a problem worth a warning.
    errors: result.errors
      .filter((e) => e.code !== "UndetectableDelimiter")
      .slice(0, 5)
      .map((e) => `Row ${(e.row ?? 0) + 2}: ${e.message}`),
  };
}

const ALIASES = {
  phone: ["phone", "number", "phone number", "phone_number", "mobile", "whatsapp", "tel", "telephone", "cell"],
  country: ["country", "country code", "country_code", "iso", "region"],
  message: ["message", "text", "msg", "prefilled message", "body"],
  label: ["name", "label", "contact", "customer", "title", "business"],
} as const;

export type ColumnKey = keyof typeof ALIASES;

/** Guess which CSV column maps to which field. */
export function guessColumns(headers: string[]): Partial<Record<ColumnKey, string>> {
  const map: Partial<Record<ColumnKey, string>> = {};
  const lower = headers.map((h) => h.toLowerCase());
  (Object.keys(ALIASES) as ColumnKey[]).forEach((key) => {
    const idx = lower.findIndex((h) => (ALIASES[key] as readonly string[]).includes(h));
    if (idx !== -1) map[key] = headers[idx];
  });
  return map;
}

export const SAMPLE_CSV = `name,phone,country,message
Downtown Store,+1 415 555 2671,US,"Hi! I'd like to ask about today's opening hours."
Order desk,020 7946 0958,GB,"Hello, I have a question about my order"
Clínica Sol,55 1234 5678,MX,
Studio Café,+33 1 23 45 67 89,,
`;
