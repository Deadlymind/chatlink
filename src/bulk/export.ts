import { t } from "@/i18n";
import { type Table, toCsv } from "@/lib/csv";
import type { NewLink } from "@/lib/links";
import type { Mapping, Row } from "@/lib/rows";

/** The columns of the result. The first eight are those of the classic design, for everybody who works on with them. */
export const resultHead = ["row", "name", "input", "country", "e164", "status", "message", "whatsapp_link", "notes"] as const;

/** Every row of the list, in its own order, with its link and what there is to say about it. Columns the app has not used come along. */
export function resultCsv(rows: readonly Row[], { head, rows: cells }: Table, mapping: Mapping): string {
  const used = new Set(Object.values(mapping));
  const others = head.map((_, at) => at).filter((at) => !used.has(at));
  const taken = new Set<string>(resultHead);
  const names = others.map((at) => {
    let name = head[at];
    for (let copy = 2; taken.has(name.toLowerCase()); copy += 1) name = `${head[at]}_${copy}`;
    taken.add(name.toLowerCase());
    return name;
  });
  return toCsv(
    [...resultHead, ...names],
    rows.map((row) => {
      const { at, name, input, country, phone, message, url, doubts, fault } = row;
      const notes = [...(fault ? [fault] : []), ...doubts].map(({ text, values }) => t(text, values)).join(" ");
      return [at + 1, name, input, phone.region ?? phone.country ?? country, url ? `+${phone.digits}` : "", phone.status, message, url, notes, ...others.map((column) => cells[at]?.[column] ?? "")];
    }),
  );
}

export const linkOf = ({ name, country, folder, phone, message, url }: Row, usualFolder: string): NewLink => ({
  label: name || phone.international,
  country: phone.country ?? country,
  phoneInput: phone.international,
  digits: phone.digits,
  message,
  url,
  ...(folder || usualFolder ? { folder: folder || usualFolder } : {}),
});
