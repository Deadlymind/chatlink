import { beforeEach, describe, expect, it } from "vitest";
import { parseTable, tableOf, toCsv } from "./csv";
import { addLinks, classicPlaces, duplicateLink, foldersOf, linksFrom, linksHead, linksRows, moveBack, moveLinks, mostLinks, onlyNew, pickLinks, putBack, readLinks, removeLinks, saveLink, savedLinks, type SavedLink, takeClassicLinks } from "./links";
import { analyzePhone } from "./phone";

const kept = new Map<string, string>();
Object.defineProperty(globalThis, "localStorage", { configurable: true, value: { getItem: (key: string) => kept.get(key) ?? null, setItem: (key: string, value: string) => void kept.set(key, value), removeItem: (key: string) => void kept.delete(key) } });
Object.defineProperty(globalThis, "window", { configurable: true, value: globalThis });
beforeEach(() => kept.clear());

/** An entry the way the classic design writes it. */
const classic = (id: string, label: string, digits: string, message = "", updatedAt = 1_700_000_000_000) => ({ id, label, country: "US", phoneInput: `+${digits}`, digits, message, url: `https://wa.me/${digits}`, createdAt: 1_700_000_000_000, updatedAt });
const store = (...links: object[]) => kept.set(classicPlaces[0], JSON.stringify(links));
const door = classic("c-1", "Door sticker", "12025550143", "Hi! 👋");
const table = classic("c-2", "Table tent", "442079460958");
const labels = () => savedLinks().map(({ label }) => label);

describe("links saved in the classic design", () => {
  it("are here at the first start, and what is stored there stays as it was", () => {
    store(door, table);
    const before = kept.get(classicPlaces[0]);
    takeClassicLinks();
    expect(labels()).toEqual(["Door sticker", "Table tent"]);
    expect(savedLinks()[0]).toMatchObject({ digits: "12025550143", message: "Hi! 👋", url: "https://wa.me/12025550143?text=Hi!%20%F0%9F%91%8B", createdAt: 1_700_000_000_000 });
    expect(kept.get(classicPlaces[0])).toBe(before);
  });

  it("come once: another start brings nothing, a new one there brings only itself", () => {
    store(door, table);
    takeClassicLinks();
    takeClassicLinks();
    expect(labels()).toHaveLength(2);
    // The classic design writes its whole list again, with the fields in another order.
    const again = Object.fromEntries(Object.entries(door).reverse());
    store(classic("c-3", "Invoice", "12025550145"), again, table);
    takeClassicLinks();
    takeClassicLinks();
    expect(labels()).toEqual(["Invoice", "Door sticker", "Table tent"]);
  });

  it("take the place of their older version, and keep the folder they were put in here", () => {
    store(door, table);
    takeClassicLinks();
    const [first] = savedLinks();
    moveLinks(new Set([first.id]), "Shop");
    store({ ...door, label: "Shop door", updatedAt: 1_700_000_009_000 }, table);
    takeClassicLinks();
    expect(labels()).toEqual(["Shop door", "Table tent"]);
    expect(savedLinks()[0]).toMatchObject({ id: first.id, folder: "Shop" });
  });

  it("stay twice when they were changed on both sides", () => {
    store(door);
    takeClassicLinks();
    const [first] = savedLinks();
    saveLink({ ...first, label: "Changed here" }, first.id);
    store({ ...door, label: "Changed there", updatedAt: 1_700_000_009_000 });
    takeClassicLinks();
    expect(labels()).toEqual(["Changed there", "Changed here"]);
    expect(new Set(savedLinks().map(({ id }) => id)).size).toBe(2);
  });

  it("do not come back after they were deleted here", () => {
    store(door, table);
    takeClassicLinks();
    removeLinks(new Set([savedLinks()[0].id]));
    takeClassicLinks();
    expect(labels()).toEqual(["Table tent"]);
  });

  it("wait outside when all places are taken, and push nobody out", () => {
    addLinks(Array.from({ length: mostLinks - 1 }, (_, at) => ({ label: `Own ${at}`, country: "US", phoneInput: "", digits: "12025550143", message: String(at), url: "" })));
    store(door, table);
    takeClassicLinks();
    expect(savedLinks()).toHaveLength(mostLinks);
    expect(labels().filter((label) => label.startsWith("Own"))).toHaveLength(mostLinks - 1);
    removeLinks(new Set([savedLinks()[mostLinks - 1].id]));
    takeClassicLinks();
    expect(labels()).toContain("Table tent");
    expect(labels().filter((label) => label === "Door sticker")).toHaveLength(1);
  });

  it("may be missing, broken or half there", () => {
    for (const text of ["{", "null", '{"a":1}', '[null,3,{"label":"no number"},{"digits":"12025550143","country":"Atlantis"}]']) {
      kept.set(classicPlaces[0], text);
      takeClassicLinks();
      expect(savedLinks()).toEqual([]);
    }
  });
});

describe("the list of links", () => {
  const some = () => addLinks(["Émile", "zoo 10", "Zoo 2"].map((label, at) => ({ label, country: "GB", phoneInput: "", digits: `44207946095${at}`, message: ["Un pain, s'il vous plaît", "", "Two tickets"][at], url: "", ...(at ? { folder: "Trips" } : {}) })));

  it("gives everything back that was removed, at its place", () => {
    some();
    const before = labels();
    const removed = removeLinks(new Set(savedLinks().slice(0, 2).map(({ id }) => id)));
    expect(labels()).toHaveLength(1);
    putBack(removed);
    putBack(removed);
    expect(labels()).toEqual(before);
  });
  it("moves links and back again", () => {
    const [first] = some();
    const before = moveLinks(new Set(savedLinks().map(({ id }) => id)), " Shop ");
    expect(foldersOf(savedLinks())).toEqual(["Shop"]);
    moveBack(before);
    expect(savedLinks().find(({ id }) => id === first.id)?.folder).toBeUndefined();
    expect(foldersOf(savedLinks())).toEqual(["Trips"]);
  });
  it("finds names without their accents, words, and numbers in every script", () => {
    some();
    const found = (query: string, folder: string | null = null) => pickLinks(savedLinks(), query, folder, "name").map(({ label }) => label);
    expect(found("emile")).toEqual(["Émile"]);
    expect(found("plait pain")).toEqual(["Émile"]);
    expect(found("020 7946 0951")).toEqual(["zoo 10"]);
    expect(found("٧٩٤٦٠٩٥٢")).toEqual(["Zoo 2"]);
    expect(found("")).toEqual(["Émile", "Zoo 2", "zoo 10"]);
    expect(found("", "")).toEqual(["Émile"]);
    expect(found("zoo", "Trips")).toEqual(["Zoo 2", "zoo 10"]);
  });
  it("makes a copy that is a link of its own", () => {
    store(door);
    takeClassicLinks();
    const copy = duplicateLink(savedLinks()[0].id);
    expect(copy).toMatchObject({ label: "Door sticker (copy)", digits: "12025550143" });
    expect(copy?.classic).toBeUndefined();
    // A change there still belongs to the first one, not to the copy.
    store({ ...door, label: "New name", updatedAt: 1_700_000_009_000 });
    takeClassicLinks();
    expect(labels().sort()).toEqual(["Door sticker (copy)", "New name"]);
  });
  it("reads broken entries as far as they are links", () => {
    const read = readLinks([{ digits: "+1 (202) 555-0143", country: "US", message: 5 }, { digits: "12025550143", country: "US", id: "a" }, { digits: "12025550144", country: "US", id: "a" }]);
    expect(read.map(({ digits }) => digits)).toEqual(["12025550143", "12025550143", "12025550144"]);
    expect(new Set(read.map(({ id }) => id)).size).toBe(3);
  });
});

describe("lists of links as files", () => {
  const back = (text: string) => linksFrom(tableOf(parseTable(text).cells), "US", analyzePhone);

  it("come back the way they were written, and not twice", () => {
    saveLink({ label: "Door, left", country: "GB", phoneInput: "020 7946 0958", digits: "442079460958", message: 'Hi "you"\n- one', url: "", folder: "Shop" });
    saveLink({ label: "", country: "US", phoneInput: "", digits: "12025550143", message: "", url: "" });
    const { links, skipped } = back(toCsv(linksHead, linksRows(savedLinks())));
    expect(skipped).toBe(0);
    expect(links.map(({ label, digits, message, folder, country }) => ({ label, digits, message, folder, country }))).toEqual([
      { label: "", digits: "12025550143", message: "", folder: undefined, country: "US" },
      { label: "Door, left", digits: "442079460958", message: 'Hi "you"\n- one', folder: "Shop", country: "GB" },
    ]);
    expect(onlyNew(links, savedLinks())).toEqual([]);
    expect(onlyNew([links[0], links[0], { ...links[0], message: "New" }], [])).toHaveLength(2);
  });

  it("may come from the classic design", () => {
    // Its columns, in its order.
    const text = toCsv(["name", "country", "e164", "message", "whatsapp_link", "created", "updated"], [["Door", "DE", "+491711234567", "Hallo", "https://wa.me/491711234567?text=Hallo", "2025-01-01T00:00:00.000Z", "2025-01-01T00:00:00.000Z"]]);
    expect(back(text).links).toEqual([{ label: "Door", country: "DE", phoneInput: "+49 171 1234567", digits: "491711234567", message: "Hallo", url: "https://wa.me/491711234567?text=Hallo" }]);
  });

  it("count the rows that hold no number", () => {
    const { links, skipped } = back("name,phone\nAna,+1 202 555 0143\nBen,\nCy,202 555");
    expect([links.length, skipped]).toEqual([1, 2]);
    expect(links.map(({ url }: { url: SavedLink["url"] }) => url)).toEqual(["https://wa.me/12025550143"]);
  });
});
