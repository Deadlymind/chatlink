import { describe, expect, it } from "vitest";
import { findLink, readLink } from "./inspect";
import { analyzePhone } from "./phone";

const read = (pasted: string, country = "GB") => readLink(pasted, country, analyzePhone);
const ids = (pasted: string, country?: string) => read(pasted, country).faults.map(({ id }) => id);

describe("finding the link", () => {
  it.each([
    ["Write to us: https://wa.me/12025550143?text=Hi%21. Thanks", "https://wa.me/12025550143?text=Hi%21"],
    ["(wa.me/12025550143)", "wa.me/12025550143"],
    ["  “https://wa.me/12025550143”  ", "https://wa.me/12025550143"],
    ['<a class="x" href="https://api.whatsapp.com/send?phone=442079460958&amp;text=Hi">x</a>', "https://api.whatsapp.com/send?phone=442079460958&text=Hi"],
    ["wa.me/12025550143?text=2 croissants & 1 loaf", "wa.me/12025550143?text=2 croissants & 1 loaf"],
  ])("in %j", (pasted, link) => expect(findLink(pasted)?.link).toBe(link));
  it.each(["https://evilwhatsapp.com/send?phone=1", "https://wa.me.example.com/123", "hello", "rwa.me/123"])("not in %j", (pasted) => expect(findLink(pasted)).toBeNull());
});

describe("what is wrong with a link", () => {
  it("knows the numbers of Mexico and Argentina as WhatsApp writes them", () => {
    expect(read("https://wa.me/5215512345678")).toMatchObject({ faults: [], clean: "https://wa.me/5215512345678" });
    expect(read("https://wa.me/5491123456789")).toMatchObject({ faults: [], clean: "https://wa.me/5491123456789" });
    // Without the 9 it is a landline. It may be meant like that.
    expect(read("https://wa.me/541123456789")).toMatchObject({ faults: [{ id: "possible", grave: false }], clean: "https://wa.me/541123456789" });
  });
  it("has nothing to say about a good one", () => {
    const good = read("https://wa.me/12025550143?text=Hi%20there");
    expect(good.faults).toEqual([]);
    expect(good.message).toBe("Hi there");
    expect(good.clean).toBe("https://wa.me/12025550143?text=Hi%20there");
  });

  it.each([
    // A plus, blanks in the number, an & and a # that cut the words, and blanks that end the link.
    ["http://wa.me/+44 20 7946 0958?text=Fish & chips, table #4", ["spaces", "and", "blank", "hash", "http", "signs"], "Fish & chips, table #4", "https://wa.me/442079460958?text=Fish%20%26%20chips%2C%20table%20%234"],
    // Without its country code; + for blanks.
    ["https://wa.me/02079460958?text=Hi+there+you", ["country", "plus"], "Hi there you", "https://wa.me/442079460958?text=Hi%20there%20you"],
    ["https://api.whatsapp.com/send?phone=%2B442079460958&text=100% sure&type=phone_number", ["blank", "percent", "idle", "long", "signs"], "100% sure", "https://wa.me/442079460958?text=100%25%20sure"],
    ["https://web.whatsapp.com/send?phone=442079460958&message=Hello", ["name", "web"], "Hello", "https://wa.me/442079460958?text=Hello"],
    ["whatsapp://send?phone=442079460958&text=Hi", ["app"], "Hi", "https://wa.me/442079460958?text=Hi"],
    ["https://wa.me/12025550143&text=Hi", ["question"], "Hi", "https://wa.me/12025550143?text=Hi"],
    // The words were put into code twice.
    ["https://wa.me/12025550143?text=Hi%2520there", ["double"], "Hi there", "https://wa.me/12025550143?text=Hi%20there"],
    // The zero that people say but do not dial.
    ["https://wa.me/44(0)2079460958", ["trunk", "signs"], "", "https://wa.me/442079460958"],
    ["https://wa.me/4402079460958", ["trunk"], "", "https://wa.me/442079460958"],
    ["https://wa.me/00442079460958", ["exit"], "", "https://wa.me/442079460958"],
    ["https://wa.me/004402079460958", ["exit", "trunk"], "", "https://wa.me/442079460958"],
    // É as old Windows programs write it.
    ["https://wa.me/12025550143?text=Caf%E9", ["old"], "Café", "https://wa.me/12025550143?text=Caf%C3%A9"],
    ["https://wa.me/12025550143?text=Hi {name}", ["blank", "gap"], "Hi {name}", "https://wa.me/12025550143?text=Hi%20%7Bname%7D"],
    ["https://wa.me/٤٤٢٠٧٩٤٦٠٩٥٨", ["script"], "", "https://wa.me/442079460958"],
    ["intent://send?phone=442079460958&text=Hi#Intent;scheme=whatsapp;package=com.whatsapp;end", ["app"], "Hi", "https://wa.me/442079460958?text=Hi"],
  ])("%j", (pasted, faults, message, clean) => {
    const reading = read(pasted);
    expect([...ids(pasted)].sort()).toEqual([...faults].sort());
    expect(reading.message).toBe(message);
    expect(reading.clean).toBe(clean);
  });

  it("cannot repair what only the owner knows", () => {
    expect(read("https://wa.me/1XXXXXXXXXX?text=Hi")).toMatchObject({ clean: null });
    expect(ids("https://wa.me/1XXXXXXXXXX?text=Hi")).toContain("placeholder");
    expect(ids("https://wa.me/?phone=")).toContain("missing");
    expect(read("https://wa.me/123").clean).toBeNull();
    expect(read("https://wa.me/02079460958", "GB").needsCountry).toBe(true);
  });

  it("knows the other places that WhatsApp links lead to", () => {
    const kinds = Object.fromEntries(["https://wa.me/message/ABCDEF123", "https://chat.whatsapp.com/ABCDEF123", "https://whatsapp.com/channel/0029Va", "https://wa.me/c/12025550143", "https://wa.me/?text=Look%20at%20this", "https://bit.ly/abc", "+44 20 7946 0958", "hello"].map((one) => [one, read(one).kind]));
    expect(kinds).toEqual({
      "https://wa.me/message/ABCDEF123": "code",
      "https://chat.whatsapp.com/ABCDEF123": "group",
      "https://whatsapp.com/channel/0029Va": "channel",
      "https://wa.me/c/12025550143": "catalogue",
      "https://wa.me/?text=Look%20at%20this": "share",
      "https://bit.ly/abc": "elsewhere",
      "+44 20 7946 0958": "number",
      hello: "nothing",
    });
  });

  it("shows the link as it was found, piece by piece", () => {
    for (const pasted of ["https://wa.me/12025550143?text=Hi%20there", "https://api.whatsapp.com/send?phone=442079460958&text=a&b&type=x", "wa.me/12025550143?utm_source=x&text=Hi"]) {
      expect(
        read(pasted)
          .pieces.map(({ text }) => text)
          .join(""),
      ).toBe(pasted);
    }
  });
});
