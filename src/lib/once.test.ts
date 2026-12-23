import { describe, expect, it } from "vitest";
import { once } from "./once";

describe("a double click", () => {
  it("does its thing once, and a click after a pause does it again", () => {
    expect([1000, 1180, 1400, 2101].map((at) => once("save a.png", at))).toEqual([true, false, false, true]);
  });
  it("keeps no other button waiting", () => {
    expect([once("save a.png", 5000), once("save a.svg", 5050), once("save a.png", 5100)]).toEqual([true, true, true]);
  });
});
