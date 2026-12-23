import { describe, expect, it } from "vitest";
import { categories, fillGaps, gapName, gapsIn, inLanguage, sample, templateOf, templates, withFill, wordsOf } from "./templates";

describe("opening lines", () => {
  it("are 25, each with a name of its own and a category that exists", () => {
    expect(templates).toHaveLength(25);
    expect(new Set(templates.map(({ id }) => id)).size).toBe(25);
    for (const { category, body, title } of templates) {
      expect(categories[category]).toBeTruthy();
      expect(body.trim() && title.trim()).toBeTruthy();
    }
    // Links from outside carry these names: /?template=cs-hours
    expect(templateOf("cs-hours")?.body).toBe("Hello, what are your opening hours this week?");
    expect([templateOf("nope"), templateOf(null)]).toEqual([undefined, undefined]);
  });

  it("have gaps, and keep those that nobody has filled", () => {
    const text = "Hi {business}, order #{order_id}: {name}, {name}";
    expect(gapsIn(text)).toEqual(["business", "order_id", "name"]);
    expect(fillGaps(text, { name: " Ana ", order_id: " " })).toBe("Hi {business}, order #{order_id}: Ana, Ana");
    expect(fillGaps("{constructor} {name}", { name: "$& {business}" })).toBe("{constructor} $& {business}");
    expect([gapName("order_id"), gapName("größe")]).toEqual(["Order id", "Größe"]);
  });

  it("let one change a gap that was filled before", () => {
    const first = withFill({ text: "", template: "ec-stock" }, "product", "rye bread");
    expect(first.text).toBe("Hello, is rye bread back in stock?");
    expect(withFill(first, "product", "a rye loaf").text).toBe("Hello, is a rye loaf back in stock?");
    expect(withFill(first, "product", "").text).toBe("Hello, is {product} back in stock?");
  });

  it("follow the language of the page only while they are untouched", () => {
    expect(wordsOf({ text: "", template: sample.id })).toBe(inLanguage(sample.body));
    expect(wordsOf({ text: "My own" })).toBe("My own");
    expect(inLanguage("one\n\ntwo")).toBe("one\n\ntwo");
  });
});
