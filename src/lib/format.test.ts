import { describe, expect, it } from "vitest";
import { nextLine, plainWords, readMarks, toggleList, toggleMark } from "./format";

/** "bold:x" for every piece that looks different; the signs themselves stand in <>. */
const seen = (message: string) =>
  readMarks(message)
    .map(({ kind, lead, spans }) => `${kind === "text" ? "" : `${kind}(${lead})`}${spans.map(({ text, sign, bold, italic, strike, code }) => (sign ? `<${text}>` : `${bold ? "b:" : ""}${italic ? "i:" : ""}${strike ? "s:" : ""}${code ? "c:" : ""}${text}`)).join("")}`)
    .join("⏎");

describe("signs in a message", () => {
  it.each([
    ["*bold* _it_ ~no~ `x`", "<*>b:bold<*> <_>i:it<_> <~>s:no<~> <`>c:x<`>"],
    ["*_both_*", "<*><_>b:i:both<_><*>"],
    // Signs only count at the edge of words.
    ["2*3*4", "2*3*4"],
    ["snake_case_name", "snake_case_name"],
    ["x * no*", "x * no*"],
    ["* one", "bullet(* )one"],
    ["*unclosed", "*unclosed"],
    ["`*x*`", "<`>c:*x*<`>"],
    ["*Hi!* 👋", "<*>b:Hi!<*> 👋"],
    ["- one\n2. two\n> three", "bullet(- )one⏎number(2. )two⏎quote(> )three"],
    ["a ```code *x*``` b", "a <```>c:code *x*<```> b"],
    ["*a\nb*", "*a⏎b*"],
  ])("reads %j", (message, wanted) => expect(seen(message)).toBe(wanted));

  it("loses nothing: put together again, the pieces are the message", () => {
    for (const message of ["*bold* and _it_\n- x\n\n```\na\n```\nend", "``` ```", "*** ___ ~~~", "\n\n", "1. \n> \n- ", "👋*👋*👋", "a ``` x ``` b *c* ```d"]) {
      expect(
        readMarks(message)
          .map(({ lead, spans }) => lead + spans.map(({ text }) => text).join(""))
          .join("\n"),
      ).toBe(message);
    }
  });

  it("reads the words without their signs", () => expect(plainWords("*Hi* there\n1. one\n- two\n> _three_")).toBe("Hi there\n1. one\ntwo\nthree"));
});

describe("the buttons above the field", () => {
  it("puts signs around the word at the caret, and takes them away again", () => {
    const on = toggleMark("hello world", 2, 2, "*");
    expect(on).toEqual({ text: "*hello* world", start: 0, end: 7 });
    expect(toggleMark(on.text, on.start, on.end, "*").text).toBe("hello world");
    expect(toggleMark("say *hello* now", 5, 10, "*").text).toBe("say hello now");
  });
  it("leaves blanks outside, gives every line its own pair, and waits in an empty field", () => {
    expect(toggleMark("say hi there", 3, 7, "_").text).toBe("say _hi_ there");
    expect(toggleMark("a\n\nb", 0, 4, "~").text).toBe("~a~\n\n~b~");
    expect(toggleMark("", 0, 0, "*")).toEqual({ text: "**", start: 1, end: 1 });
  });
  it("makes lists and undoes them", () => {
    expect(toggleList("a\nb\n\nc", 0, 6, "number").text).toBe("1. a\n2. b\n\n3. c");
    expect(toggleList("- a\n- b", 0, 7, "number").text).toBe("1. a\n2. b");
    expect(toggleList("1. a\n2. b", 0, 9, "number").text).toBe("a\nb");
    expect(toggleList("one\ntwo", 5, 5, "quote")).toEqual({ text: "one\n> two", start: 7, end: 7 });
  });
  it("goes on with a list at Enter, and ends it on an empty line", () => {
    expect(nextLine("1. rye", 6, 6)).toEqual({ text: "1. rye\n2. ", start: 10, end: 10 });
    expect(nextLine("- a\n- ", 6, 6)).toEqual({ text: "- a\n", start: 4, end: 4 });
    expect(nextLine("no list", 7, 7)).toBeNull();
  });
});
