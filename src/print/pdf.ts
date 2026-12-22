import { parseHex } from "@/qr/colour";
import { inksOf, isPlain } from "@/qr/draw";
import { follow, type Outline } from "@/qr/outline";
import type { Drawn, Item, Page, Piece } from "./page";

/**
 * A small PDF writer: outlines, dashed lines and codes, all as vectors. A piece that repeats
 * on a sheet is stored once.
 */
const point = 72 / 25.4;
const number = (value: number) => String(Math.round(value * 1e4) / 1e4);
const latin = (text: string) => Uint8Array.from(text, (letter) => letter.charCodeAt(0) & 255);
const rgb = (hex: string) => parseHex(hex).map((part) => number(part / 255)).join(" ");

/** Path commands. A quarter circle is one Bézier curve, off by less than a thousandth of its radius. */
function pathOf(outline: Outline): string {
  const out: string[] = [];
  const bend = 0.5522847498;
  follow(outline, {
    move: (x, y) => out.push(`${number(x)} ${number(y)} m`),
    line: (x, y) => out.push(`${number(x)} ${number(y)} l`),
    round: (cx, cy, x, y, fromX, fromY) =>
      out.push(`${number(fromX + (cx - fromX) * bend)} ${number(fromY + (cy - fromY) * bend)} ${number(x + (cx - x) * bend)} ${number(y + (cy - y) * bend)} ${number(x)} ${number(y)} c`),
    close: () => out.push("h"),
  });
  return out.join("\n");
}

async function deflate(bytes: Uint8Array<ArrayBuffer>): Promise<Uint8Array<ArrayBuffer> | null> {
  if (typeof CompressionStream === "undefined") return null;
  const stream = new Blob([bytes]).stream().pipeThrough(new CompressionStream("deflate"));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

class Writer {
  private chunks: Uint8Array<ArrayBuffer>[] = [latin("%PDF-1.7\n%\u00e2\u00e3\u00cf\u00d3\n")];
  private size = this.chunks[0].length;
  private places: number[] = [];
  private put(bytes: Uint8Array<ArrayBuffer>) {
    this.chunks.push(bytes);
    this.size += bytes.length;
  }
  reserve(): number {
    this.places.push(0);
    return this.places.length;
  }
  write(id: number, body: string): number {
    this.places[id - 1] = this.size;
    this.put(latin(`${id} 0 obj\n${body}\nendobj\n`));
    return id;
  }
  add(body: string): number {
    return this.write(this.reserve(), body);
  }
  async stream(entries: string, bytes: Uint8Array<ArrayBuffer>): Promise<number> {
    const packed = await deflate(bytes);
    const data = packed ?? bytes;
    const id = this.reserve();
    this.places[id - 1] = this.size;
    this.put(latin(`${id} 0 obj\n<< ${entries}${packed ? " /Filter /FlateDecode" : ""} /Length ${data.length} >>\nstream\n`));
    this.put(data);
    this.put(latin("\nendstream\nendobj\n"));
    return id;
  }
  end(root: number, info: number): Blob {
    const start = this.size;
    const rows = this.places.map((place) => `${String(place).padStart(10, "0")} 00000 n \n`).join("");
    const count = this.places.length + 1;
    this.put(latin(`xref\n0 ${count}\n0000000000 65535 f \n${rows}trailer\n<< /Size ${count} /Root ${root} 0 R /Info ${info} 0 R >>\nstartxref\n${start}\n%%EOF\n`));
    return new Blob(this.chunks, { type: "application/pdf" });
  }
}

/** Text of a PDF entry in UTF-16, so that titles work in every script. */
const textEntry = (text: string) => `<FEFF${Array.from({ length: text.length }, (_, at) => text.charCodeAt(at).toString(16).padStart(4, "0")).join("").toUpperCase()}>`;

function itemContent(item: Item, drawn: Drawn): string {
  switch (item.kind) {
    case "shape":
      return `${rgb(item.colour)} rg\n${pathOf(item.outline)}\nf`;
    case "rim":
      return `q\n${rgb(item.colour)} RG\n${number(item.width)} w\n[${(item.dash ?? []).map(number).join(" ")}] 0 d\n${pathOf(item.outline)}\nS\nQ`;
    case "words": {
      const path = pathOf(drawn(item.text, item.weight));
      return path ? `q\n${rgb(item.colour)} rg\n${number(item.size)} 0 0 ${number(item.size)} ${number(item.x)} ${number(item.y)} cm\n${path}\nf\nQ` : "";
    }
    default: {
      const { look, size, ink } = item.drawing;
      const { base, tints } = inksOf(item.drawing);
      const scale = Math.round((item.size / size) * 1e6) / 1e6;
      const shape = pathOf(ink);
      const over = tints.map((tint) => `${rgb(tint.colour)} rg\n${pathOf(tint.squares)}\nf`).join("\n");
      // Round squares: what comes on top is cut to the shape below it.
      const cut = over && !isPlain(look) ? `${shape}\nW n\n` : "";
      return `q\n${scale} 0 0 ${scale} ${number(item.x)} ${number(item.y)} cm\n${rgb(look.background)} rg\n0 0 ${size} ${size} re\nf\n${rgb(base)} rg\n${shape}\nf\n${cut}${over}\nQ`;
    }
  }
}

export async function pagesToPdf(pages: readonly Page[], title: string, drawn: Drawn, when = new Date()): Promise<Blob> {
  const pdf = new Writer();
  const catalog = pdf.reserve();
  const tree = pdf.reserve();
  const known = new Map<Piece, { id: number; name: string }>();
  const ids: number[] = [];
  for (const page of pages) {
    const used = new Set<string>();
    // Millimetres from the top left corner, like everywhere else in the app.
    const body = [`${number(point)} 0 0 ${number(-point)} 0 ${number(page.height * point)} cm`];
    for (const { piece, x, y, turned } of page.placed) {
      let form = known.get(piece);
      if (!form) {
        const content = piece.items.map((item) => itemContent(item, drawn)).join("\n");
        // Colour may run over the edge of a piece, so its frame is a little larger.
        const id = await pdf.stream(`/Type /XObject /Subtype /Form /BBox [-10 -10 ${number(piece.width + 10)} ${number(piece.height + 10)}] /Resources << >>`, latin(content));
        form = { id, name: `P${known.size}` };
        known.set(piece, form);
      }
      used.add(`/${form.name} ${form.id} 0 R`);
      const [a, dx, dy] = turned ? [-1, x + piece.width, y + piece.height] : [1, x, y];
      body.push("q", `${a} 0 0 ${a} ${number(dx)} ${number(dy)} cm`, `/${form.name} Do`, "Q");
    }
    const content = await pdf.stream("", latin(body.join("\n")));
    const frame = `[0 0 ${number(page.width * point)} ${number(page.height * point)}]`;
    const { trim } = page;
    // PDF counts from the bottom.
    const cut = trim ? ` /BleedBox ${frame} /TrimBox [${[trim.x, page.height - trim.y - trim.height, trim.x + trim.width, page.height - trim.y].map((value) => number(value * point)).join(" ")}]` : "";
    ids.push(pdf.add(`<< /Type /Page /Parent ${tree} 0 R /MediaBox ${frame}${cut} /Contents ${content} 0 R /Resources << /XObject << ${[...used].join(" ")} >> >> >>`));
  }
  pdf.write(tree, `<< /Type /Pages /Count ${ids.length} /Kids [${ids.map((id) => `${id} 0 R`).join(" ")}] >>`);
  pdf.write(catalog, `<< /Type /Catalog /Pages ${tree} 0 R /ViewerPreferences << /PrintScaling /None /DisplayDocTitle true >> >>`);
  const stamp = when.toISOString().replace(/[-:T]/g, "").slice(0, 14);
  const info = pdf.add(`<< /Title ${textEntry(title)} /Producer (ChatLink) /CreationDate (D:${stamp}Z) >>`);
  return pdf.end(catalog, info);
}
