import { t } from "@/i18n";
import { parseTable, type Table, tableOf, textOf } from "@/lib/csv";
import { guessColumns, mostRows } from "@/lib/rows";

/** From a file, or from text that somebody has copied, to a table. */
export const accept = ".csv,.tsv,.txt,.xlsx,.xlsm,.ods";
const mostBytes = 5 * 1024 * 1024;

export type Found = {
  /** The name of the sheet, when there are several. */
  name: string;
  table: Table;
  /** Rows that were left out because there are too many. */
  left: number;
  /** The line of a quotation mark that is never closed, or 0. */
  quote: number;
};
/** Says in the language of the page why a file cannot be used. */
export class Refusal extends Error {}

const found = (name: string, cells: readonly (readonly string[])[], quote = 0): Found => {
  const { head, rows } = tableOf(cells);
  return { name, table: { head, rows: rows.slice(0, mostRows) }, left: Math.max(0, rows.length - mostRows), quote };
};

export function fromText(text: string): Found {
  const { cells, open } = parseTable(text);
  return found("", cells, open);
}

/** Every sheet with something in it; the first one with phone numbers comes first. */
export async function fromFile(file: File): Promise<Found[]> {
  if (file.size > mostBytes) throw new Refusal(t("That file is over 5 MB. Split it into smaller files."));
  const bytes = await file.arrayBuffer().catch(() => null);
  if (!bytes) throw new Refusal(t("Could not read this file."));
  let sheets: Found[];
  // Whatever its name says: a workbook is an archive, and archives begin with PK.
  const [first, second] = new Uint8Array(bytes);
  if (first === 0x50 && second === 0x4b) {
    const { readWorkbook } = await import("@/files/workbook");
    sheets = await readWorkbook(bytes).then(
      (all) => all.map(({ name, cells }) => found(name, cells)),
      () => {
        throw new Refusal(t("There is no table in this file, or a password protects it."));
      },
    );
  } else if (/\.(?:xlsx|xlsm|ods)$/i.test(file.name)) throw new Refusal(t("There is no table in this file, or a password protects it."));
  else sheets = [fromText(textOf(bytes))];
  const filled = sheets.filter(({ table }) => table.rows.length);
  if (!filled.length) throw new Refusal(t("There are no rows in this file."));
  const best = filled.findIndex(({ table }) => guessColumns(table).phone !== undefined);
  return best > 0 ? [filled[best], ...filled.filter((_, at) => at !== best)] : filled;
}
