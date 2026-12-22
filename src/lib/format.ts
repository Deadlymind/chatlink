/**
 * What WhatsApp does with signs in a message: *bold*, _italic_, ~struck~, `code`, ``` for a block,
 * lists with "- ", "* " and "1. ", quotes with "> ". The signs stay in the text; only the display changes.
 */
export type Look = { bold?: true; italic?: true; strike?: true; code?: true };
export type Span = Look & { text: string; /** One of the signs themselves: shown while writing, gone in the chat. */ sign?: true };
export type Line = { kind: "text" | "bullet" | "number" | "quote"; /** "- " or "1. " as it was typed. */ lead: string; spans: Span[] };

const inline = { "*": "bold", _: "italic", "~": "strike" } as const;
type Mark = keyof typeof inline;
const isMark = (sign: string): sign is Mark => sign in inline;
const isWord = (sign: string | undefined) => !!sign && /[\p{L}\p{N}]/u.test(sign);
const isBlank = (sign: string | undefined) => sign === undefined || /\s/.test(sign);

/** Where the pair of a sign closes, or -1. Signs only count at the edge of words: 2*3*4 stays as it is. */
function closing(signs: readonly string[], from: number, sign: string): number {
  if (isWord(signs[from - 1]) || isBlank(signs[from + 1]) || signs[from + 1] === sign) return -1;
  for (let at = from + 2; at < signs.length; at += 1) if (signs[at] === sign && !isBlank(signs[at - 1]) && !isWord(signs[at + 1])) return at;
  return -1;
}

function spansOf(text: string, look: Look): Span[] {
  const signs = Array.from(text);
  const out: Span[] = [];
  let plain = "";
  const flush = () => {
    if (plain) out.push({ ...look, text: plain });
    plain = "";
  };
  for (let at = 0; at < signs.length; at += 1) {
    const sign = signs[at];
    const mark = sign === "`" ? "code" : isMark(sign) ? inline[sign] : undefined;
    const end = mark && !look[mark] ? closing(signs, at, sign) : -1;
    if (!mark || end < 0) {
      plain += sign;
      continue;
    }
    flush();
    const inner = signs.slice(at + 1, end).join("");
    const next: Look = { ...look, [mark]: true };
    out.push({ ...next, text: sign, sign: true }, ...(mark === "code" ? [{ ...next, text: inner }] : spansOf(inner, next)), { ...next, text: sign, sign: true });
    at = end;
  }
  flush();
  return out;
}

const leads: readonly [RegExp, Line["kind"]][] = [
  [/^[-*•] (?=\S)/, "bullet"],
  [/^\d{1,3}\. (?=\S)/, "number"],
  [/^> ?(?=\S)/, "quote"],
];

/** Takes a message apart, line by line. Put together again, leads and spans are the message as it was. */
export function readMarks(message: string): Line[] {
  const lines: Line[] = [{ kind: "text", lead: "", spans: [] }];
  const write = (text: string, block: boolean) => {
    text.split("\n").forEach((part, index) => {
      if (index) lines.push({ kind: "text", lead: "", spans: [] });
      const line = lines[lines.length - 1];
      if (!part) return;
      if (block) {
        line.spans.push({ text: part, code: true });
        return;
      }
      const lead = line.spans.length ? undefined : leads.find(([pattern]) => pattern.test(part));
      if (lead) {
        line.lead = lead[0].exec(part)?.[0] ?? "";
        line.kind = lead[1];
      }
      line.spans.push(...spansOf(part.slice(line.lead.length), {}));
    });
  };
  // Blocks come first: inside them no other sign means anything.
  const blocks = /```(?=[\s\S]*?[^\s`][\s\S]*?```)([\s\S]+?)```/g;
  let from = 0;
  for (const found of message.matchAll(blocks)) {
    write(message.slice(from, found.index), false);
    const fence: Span = { text: "```", code: true, sign: true };
    lines[lines.length - 1].spans.push(fence);
    write(found[1], true);
    lines[lines.length - 1].spans.push({ ...fence });
    from = found.index + found[0].length;
  }
  write(message.slice(from), false);
  return lines;
}

/** The words without their signs, as they are read out or shown in one line. */
export const plainWords = (message: string): string =>
  readMarks(message)
    .map(({ kind, lead, spans }) => (kind === "number" ? lead : "") + spans.map((span) => (span.sign ? "" : span.text)).join(""))
    .join("\n");

/* ------------------------- the buttons above the field ------------------------- */

export type Edit = { text: string; start: number; end: number };
export type MarkButton = "*" | "_" | "~" | "`";

/** Puts a pair of signs around the selection, or takes it away when it is there already. */
export function toggleMark(text: string, start: number, end: number, sign: MarkButton): Edit {
  let from = Math.min(start, end);
  let to = Math.max(start, end);
  if (from === to) {
    // Nothing selected: the word at the caret.
    while (from > 0 && isWord(text[from - 1])) from -= 1;
    while (to < text.length && isWord(text[to])) to += 1;
    if (from === to) return { text: `${text.slice(0, from)}${sign}${sign}${text.slice(to)}`, start: from + 1, end: from + 1 };
  }
  // Signs do not reach over a line break, so every line gets its own pair.
  const pieces = text.slice(from, to).split("\n");
  const trimmed = pieces.map((piece) => ({ before: /^\s*/.exec(piece)?.[0] ?? "", body: piece.trim(), after: piece.trim() ? (/\s*$/.exec(piece)?.[0] ?? "") : "" }));
  const filled = trimmed.filter(({ body }) => body);
  if (!filled.length) return { text, start: from, end: to };
  if (pieces.length === 1) {
    const { before, body, after } = trimmed[0];
    const left = from + before.length;
    const right = to - after.length;
    if (text[left - 1] === sign && text[right] === sign) return { text: text.slice(0, left - 1) + body + text.slice(right + 1), start: left - 1, end: right - 1 };
  }
  const has = filled.every(({ body }) => body.length > 2 && body.startsWith(sign) && body.endsWith(sign));
  const changed = trimmed.map(({ before, body, after }) => before + (body ? (has ? body.slice(1, -1) : sign + body + sign) : "") + after).join("\n");
  return { text: text.slice(0, from) + changed + text.slice(to), start: from, end: from + changed.length };
}

export type ListButton = "bullet" | "number" | "quote";

/** Turns the lines of the selection into a list, or back into plain lines. */
export function toggleList(text: string, start: number, end: number, kind: ListButton): Edit {
  const from = text.lastIndexOf("\n", Math.min(start, end) - 1) + 1;
  const stop = text.indexOf("\n", Math.max(start, end));
  const to = stop < 0 ? text.length : stop;
  const lines = text.slice(from, to).split("\n");
  const kindOf = (line: string) => leads.find(([pattern]) => pattern.test(line));
  const bare = (line: string) => line.replace(/^(?:[-*•] |\d{1,3}\. |> ?)/, "");
  const all = lines.every((line) => !line.trim() || kindOf(line)?.[1] === kind);
  let count = 0;
  const changed = lines
    .map((line) => {
      if (!line.trim() && lines.length > 1) return line;
      if (all && line.trim()) return bare(line);
      count += 1;
      return (kind === "bullet" ? "- " : kind === "number" ? `${count}. ` : "> ") + bare(line);
    })
    .join("\n");
  const next = text.slice(0, from) + changed + text.slice(to);
  // A single caret stays in its line, a selection covers the lines it touched.
  return start === end ? { text: next, start: Math.max(from, start + changed.length - (to - from)), end: Math.max(from, start + changed.length - (to - from)) } : { text: next, start: from, end: from + changed.length };
}

/** Enter inside a list starts its next line; on an empty one it ends the list. Null when it is an ordinary Enter. */
export function nextLine(text: string, start: number, end: number): Edit | null {
  if (start !== end) return null;
  const from = text.lastIndexOf("\n", start - 1) + 1;
  const line = text.slice(from, start);
  const [, lead, rest] = /^([-*•] |\d{1,3}\. |> )(.*)$/.exec(line) ?? [];
  if (!lead) return null;
  if (!rest.trim()) return { text: text.slice(0, from) + text.slice(start), start: from, end: from };
  const next = `\n${/^\d/.test(lead) ? `${Number.parseInt(lead, 10) + 1}. ` : lead}`;
  return { text: text.slice(0, start) + next + text.slice(start), start: start + next.length, end: start + next.length };
}
