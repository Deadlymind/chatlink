/** ZIP files: written without packing (pictures are packed already), read with the browser's own unpacker. */
const table = new Uint32Array(256).map((_, at) => {
  let value = at;
  for (let step = 0; step < 8; step += 1) value = value & 1 ? 0xedb88320 ^ (value >>> 1) : value >>> 1;
  return value >>> 0;
});
export function crc32(bytes: Uint8Array): number {
  let value = 0xffffffff;
  for (const byte of bytes) value = table[(value ^ byte) & 255] ^ (value >>> 8);
  return (value ^ 0xffffffff) >>> 0;
}

export type Entry = { name: string; bytes: Uint8Array<ArrayBuffer> };

export function zip(entries: readonly Entry[], when: Date): Blob {
  const time = (when.getHours() << 11) | (when.getMinutes() << 5) | (when.getSeconds() >> 1);
  const date = ((Math.max(1980, when.getFullYear()) - 1980) << 9) | ((when.getMonth() + 1) << 5) | when.getDate();
  const files: Uint8Array<ArrayBuffer>[] = [];
  const index: Uint8Array<ArrayBuffer>[] = [];
  let at = 0;
  for (const { name, bytes } of entries) {
    const path = new TextEncoder().encode(name);
    const sum = crc32(bytes);
    // What the entry and its line in the index have in common; bit 11 says that names are UTF-8.
    const common = (view: DataView, from: number) => {
      view.setUint16(from, 20, true);
      view.setUint16(from + 2, 0x0800, true);
      view.setUint16(from + 4, 0, true);
      view.setUint16(from + 6, time, true);
      view.setUint16(from + 8, date, true);
      view.setUint32(from + 10, sum, true);
      view.setUint32(from + 14, bytes.length, true);
      view.setUint32(from + 18, bytes.length, true);
      view.setUint16(from + 22, path.length, true);
    };
    const head = new Uint8Array(30 + path.length);
    const headView = new DataView(head.buffer);
    headView.setUint32(0, 0x04034b50, true);
    common(headView, 4);
    head.set(path, 30);
    const line = new Uint8Array(46 + path.length);
    const lineView = new DataView(line.buffer);
    lineView.setUint32(0, 0x02014b50, true);
    lineView.setUint16(4, 20, true);
    common(lineView, 6);
    lineView.setUint32(42, at, true);
    line.set(path, 46);
    files.push(head, bytes);
    index.push(line);
    at += head.length + bytes.length;
  }
  const size = index.reduce((sum, line) => sum + line.length, 0);
  const end = new Uint8Array(22);
  const view = new DataView(end.buffer);
  view.setUint32(0, 0x06054b50, true);
  view.setUint16(8, entries.length, true);
  view.setUint16(10, entries.length, true);
  view.setUint32(12, size, true);
  view.setUint32(16, at, true);
  return new Blob([...files, ...index, end], { type: "application/zip" });
}

/** The parts of an archive by name, or null when it is none. A part is only unpacked when it is asked for. */
export function unzip(file: ArrayBuffer): Map<string, () => Promise<string>> | null {
  const view = new DataView(file);
  let end = file.byteLength - 22;
  const stop = Math.max(0, end - 65_535);
  while (end >= stop && view.getUint32(end, true) !== 0x06054b50) end -= 1;
  if (end < stop || end < 0) return null;
  const parts = new Map<string, () => Promise<string>>();
  let at = view.getUint32(end + 16, true);
  for (let left = view.getUint16(end + 10, true); left > 0 && at + 46 <= file.byteLength && view.getUint32(at, true) === 0x02014b50; left -= 1) {
    const [method, packed, long, extra, note, start] = [view.getUint16(at + 10, true), view.getUint32(at + 20, true), view.getUint16(at + 28, true), view.getUint16(at + 30, true), view.getUint16(at + 32, true), view.getUint32(at + 42, true)];
    const name = new TextDecoder().decode(new Uint8Array(file, at + 46, long));
    parts.set(name, async () => {
      const from = start + 30 + view.getUint16(start + 26, true) + view.getUint16(start + 28, true);
      const body = new Blob([new Uint8Array(file, from, packed)]);
      return new Response(method === 0 ? body : body.stream().pipeThrough(new DecompressionStream("deflate-raw"))).text();
    });
    at += 46 + long + extra + note;
  }
  return parts;
}

/** Never the same file name twice in one archive. */
export function namer(): (wanted: string) => string {
  const used = new Set<string>();
  return (wanted) => {
    const [, stem, ending] = /^(.*?)(\.[a-z0-9]+)?$/i.exec(wanted) ?? ["", wanted, ""];
    let name = wanted;
    for (let copy = 2; used.has(name.toLowerCase()); copy += 1) name = `${stem}-${copy}${ending ?? ""}`;
    used.add(name.toLowerCase());
    return name;
  };
}
