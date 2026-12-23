import { fileName } from "@/kit";
import { type Entry, namer, zip } from "@/files/zip";
import { drawQr, type QrLook } from "@/qr/draw";
import { codePng, codeSvg } from "./export";

export type CodeKind = "png" | "svg";
export type Coded = { name: string; digits: string; url: string };
/** Draws many codes into one archive. Gives the page a breath between them, and stops when it is told to. */
export async function codesZip(links: readonly Coded[], { look, kind, list, onDone, stopped }: { look: QrLook; kind: CodeKind; /** The list itself goes in as well. */ list: string; onDone: (count: number) => void; stopped: () => boolean }): Promise<{ archive: Blob; dense: number } | null> {
  const nameOf = namer();
  const entries: Entry[] = [{ name: nameOf("list.csv"), bytes: new TextEncoder().encode(list) }];
  let dense = 0;
  let last = performance.now();
  for (const [at, { name, digits, url }] of links.entries()) {
    if (stopped()) return null;
    const drawing = drawQr(url, look);
    if (!drawing) dense += 1;
    else {
      const bytes = kind === "svg" ? new TextEncoder().encode(codeSvg(drawing)) : new Uint8Array(await (await codePng(drawing, 1024)).arrayBuffer());
      entries.push({ name: nameOf(fileName(name, kind, `whatsapp-${digits}`)), bytes });
    }
    if (performance.now() - last > 60) {
      onDone(at + 1);
      await new Promise((resolve) => setTimeout(resolve));
      last = performance.now();
    }
  }
  return { archive: zip(entries, new Date()), dense };
}
