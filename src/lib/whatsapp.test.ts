import { describe, expect, it } from "vitest";
import { buildWaLink, encodeWords, linkParts, tidyMessage } from "./whatsapp";

describe("the link", () => {
  it.each([
    ["Hi, 50% off & more?\nSee you!", "Hi%2C%2050%25%20off%20%26%20more%3F%0ASee%20you%21"],
    ["it's (new) *bold*", "it%27s%20%28new%29%20%2Abold%2A"],
    ["#4 + 5 = 9", "%234%20%2B%205%20%3D%209"],
    // A full stop at the very end is cut off by programs that turn text into links.
    ["Wait for me...", "Wait%20for%20me%2E%2E%2E"],
    ["Hello 👋", "Hello%20%F0%9F%91%8B"],
    ["Grüße", "Gr%C3%BC%C3%9Fe"],
    ["مرحبا", "%D9%85%D8%B1%D8%AD%D8%A8%D8%A7"],
    ["one\r\ntwo\rthree\n\n  ", "one%0Atwo%0Athree"],
  ])("writes %j in code", (words, code) => {
    expect(encodeWords(words)).toBe(code);
    expect(buildWaLink("12025550143", words)).toBe(`https://wa.me/12025550143?text=${code}`);
  });

  it("gives every message back the way a browser reads it", () => {
    for (const words of ["a+b & c=d #1?", "100% (sure)!", "“Quotes” ’n’ …", "👩‍👩‍👧‍👦 and 🇩🇪", "  two blanks in front", "tab\there", "back\\slash / slash"]) {
      expect(new URL(buildWaLink("491711234567", words)).searchParams.get("text")).toBe(words);
      expect(decodeURIComponent(encodeWords(words))).toBe(words);
    }
  });

  it("survives half an emoji, which no browser can write", () => {
    expect(tidyMessage("cut \ud83d")).toBe("cut");
    expect(encodeWords("a\udc4bb")).toBe("ab");
    expect(encodeWords("whole 👋 stays")).toBe("whole%20%F0%9F%91%8B%20stays");
  });

  it("has no words without words, and only digits in its number", () => {
    expect(buildWaLink("+49 171 1234567", " \n ")).toBe("https://wa.me/491711234567");
    const parts = linkParts("12025550143", "Hi");
    expect(parts).toEqual({ address: "https://wa.me/", number: "12025550143", words: "?text=Hi" });
    expect(parts.address + parts.number + parts.words).toBe(buildWaLink("12025550143", "Hi"));
  });
});
