import jsQR from "jsqr";
import { describe, expect, it } from "vitest";
import { buildWaLink } from "@/lib/whatsapp";
import { contrast, fullHex } from "./colour";
import { defaultLook, doubtsAbout, drawQr, partInks, partRanges, type QrLook, toSvg } from "./draw";
import { type Code, damage, encode, type Level, levels, roomFor, versionFor } from "./encode";

/** What another program reads in a code, dot by dot. */
function read({ size, dark }: Code, scale = 4, quiet = 4): string | undefined {
  const width = (size + quiet * 2) * scale;
  const data = new Uint8ClampedArray(width * width * 4).fill(255);
  for (let y = 0; y < size * scale; y += 1)
    for (let x = 0; x < size * scale; x += 1)
      if (dark[Math.floor(y / scale) * size + Math.floor(x / scale)]) {
        const at = ((y + quiet * scale) * width + x + quiet * scale) * 4;
        data.fill(0, at, at + 3);
      }
  return jsQR(data, width, width)?.data;
}

describe("the code", () => {
  it("is read back by another program, in every level and script", () => {
    for (const words of ["Hi, can you keep a rye loaf for me until five?", "नमस्ते, दुकान कब खुलती है?", "👋🥐 1234567890 ABC", "x".repeat(700)]) {
      for (const level of levels) {
        const link = buildWaLink("12025550143", words);
        const code = encode(link, level);
        expect(code && read(code), `${level} ${words.slice(0, 12)}`).toBe(link);
      }
    }
  });

  it("holds as much as the standard says", () => {
    const fits = (count: number, level: Level) => versionFor("a".repeat(count), level) !== null;
    expect([fits(2953, "L"), fits(2954, "L"), fits(1273, "H"), fits(1274, "H")]).toEqual([true, false, true, false]);
    // Version 1 has 26 code words; level M spends ten of them on repair.
    expect([roomFor(1, "M"), roomFor(40, "L")]).toEqual([16, 2956]);
    expect(drawQr("a".repeat(3000), defaultLook)).toBeNull();
  });

  it("knows which squares carry which letter", () => {
    // Two contents that differ in one letter differ in the squares of that letter, and in repair squares.
    const link = "https://wa.me/12025550143?text=Hi%20there";
    for (const at of [0, 16, 24, 32, 40]) {
      // A digit for a digit and a letter for a letter: otherwise the code is put together another way.
      const other = `${link.slice(0, at)}${/\d/.test(link[at]) ? (Number(link[at]) + 3) % 10 : link[at] === "x" ? "y" : "x"}${link.slice(at + 1)}`;
      const [a, b] = [link, other].map((content) => encode(content, "M", { version: 5, mask: 3 }) as Code);
      const changed = Array.from(a.letter).filter((letter, index) => letter >= 0 && a.dark[index] !== b.dark[index]);
      expect(changed.length, `letter ${at}`).toBeGreaterThan(0);
      // Three digits share their squares, so there the neighbours may change as well.
      const near = /\d/.test(link[at]) ? 2 : 0;
      expect(changed.every((letter) => Math.abs(letter - at) <= near), `letter ${at}: ${changed}`).toBe(true);
    }
  });

  it("knows how much of it may be covered", () => {
    const code = encode("https://wa.me/12025550143", "H") as Code;
    expect(damage(code, () => false).worst).toBe(0);
    expect(damage(code, () => true).worst).toBeGreaterThan(code.repairs);
  });
});

describe("the look", () => {
  const link = buildWaLink("12025550143", "Hi");
  const look = (patch: Partial<QrLook>) => drawQr(link, { ...defaultLook, ...patch });

  it("cuts a link into the three pieces that get a colour each", () => {
    expect(partRanges(link)).toEqual({ address: [0, 14], number: [14, 25], words: [25, 33] });
    expect(partRanges("https://wa.me/12025550143")?.words).toEqual([25, 25]);
    expect(partRanges("https://example.com")).toBeNull();
  });

  it("only uses colours that a scanner tells from white", () => {
    for (const ink of Object.values(partInks)) expect(contrast(ink, "#ffffff")).toBeGreaterThan(4.5);
  });

  it("warns before a code cannot be read", () => {
    const doubts = (patch: Partial<QrLook>) => {
      const drawing = look(patch);
      return drawing ? doubtsAbout(drawing) : ["none"];
    };
    expect(doubts({})).toEqual([]);
    expect(doubts({ colours: "one", foreground: "#ffe07a" })).toContain("contrast");
    expect(doubts({ colours: "one", foreground: "#ffffff", background: "#0d2e22" })).toContain("inverted");
    expect(doubts({ margin: 1 })).toContain("margin");
  });

  it("repairs more when a bubble covers its middle", () => {
    const drawing = look({ bubble: true, level: "L" });
    expect(drawing && levels.indexOf(drawing.level)).toBeGreaterThan(0);
  });

  it("writes a file that says what it is and carries no address of ours", () => {
    const drawing = look({});
    const svg = drawing ? toSvg(drawing, 512, 'A <code> & "more"') : "";
    expect(svg).toMatch(/^<svg[^>]*width="512"/);
    expect(svg).toContain("&#60;code&#62;");
    expect(svg).not.toMatch(/deadlymind|script|<image/i);
  });

  it("reads short and long colours", () => expect(["#abc", "ABCDEF"].map(fullHex)).toEqual(["#aabbcc", "#abcdef"]));
});
