import { describe, expect, it } from "vitest";
import { parseTable, tableOf } from "@/lib/csv";
import { analyzePhone } from "@/lib/phone";
import { guessColumns, makeRows, type Mapping } from "@/lib/rows";
import { exampleTable, exampleWords, templateTable } from "./example";
import { linkOf, resultCsv, resultHead } from "./export";
import { fromFile, fromText, Refusal } from "./open";
import { countStates, findRows } from "./people";
import { readBulk, withCell } from "./work";

const rowsOf = (table: ReturnType<typeof tableOf>, message = "", mapping: Mapping = guessColumns(table)) => makeRows(table, { mapping, country: "US", message, analyze: analyzePhone });
const file = (text: string, name = "list.csv") => new File([text], name);

describe("the example", () => {
  it("shows one row that is broken, one to look at, and four that work", () => {
    const rows = rowsOf(exampleTable(), exampleWords());
    expect(countStates(rows)).toEqual({ all: 6, fault: 1, check: 1, fine: 4 });
    expect(rows.map(({ phone }) => phone.digits).filter((_, at) => at !== 3)).toEqual(["12025550143", "442079460958", "493023125012", "33199001234", "61491570156"]);
  });
  it("has a template that this app reads without any help", () => {
    const table = templateTable();
    expect(Object.keys(guessColumns(table)).sort()).toEqual(["country", "folder", "message", "name", "phone"]);
    expect(countStates(rowsOf(table)).fine).toBe(2);
  });
});

describe("lists that come in", () => {
  it("are read from files and from the clipboard alike", async () => {
    const text = "name;phone\nAna;+1 202 555 0143\n;\nBen;+1 202 555 0144\n";
    const [one] = await fromFile(file(text));
    expect(one.table).toEqual({ head: ["name", "phone"], rows: [["Ana", "+1 202 555 0143"], ["Ben", "+1 202 555 0144"]] });
    expect(fromText("Ana\t+1 202 555 0143\nBen\t+1 202 555 0144").table.rows).toHaveLength(2);
  });
  it("keep the first 5000 rows and say how many are left out", () => {
    const { table, left } = fromText(`phone\n${"+1 202 555 0143\n".repeat(5003)}`);
    expect([table.rows.length, left]).toEqual([5000, 3]);
  });
  it("are refused with a reason", async () => {
    await expect(fromFile(file("", "empty.csv"))).rejects.toThrow(Refusal);
    await expect(fromFile(file("not a workbook", "list.xlsx"))).rejects.toThrow("There is no table in this file, or a password protects it.");
    await expect(fromFile(file("x".repeat(5 * 1024 * 1024 + 1)))).rejects.toThrow("That file is over 5 MB. Split it into smaller files.");
  });
});

describe("a row that somebody repairs", () => {
  it("changes one cell, and gets a column when there is none", () => {
    const table = { head: ["who", "phone"], rows: [["Ana", "202 555"], ["Ben"]] };
    const mapping = { phone: 1, name: 0 };
    const fixed = withCell(table, mapping, 0, "phone", "+1 202 555 0143");
    expect(fixed.table.rows).toEqual([["Ana", "+1 202 555 0143"], ["Ben", ""]]);
    const more = withCell(fixed.table, fixed.mapping, 1, "message", "Hi Ben");
    expect(more).toEqual({ mapping: { phone: 1, name: 0, message: 2 }, table: { head: ["who", "phone", "message"], rows: [["Ana", "+1 202 555 0143", ""], ["Ben", "", "Hi Ben"]] } });
    expect(table.rows[0][1]).toBe("202 555");
  });
  it("is found by name, by words and by number, however that is written", () => {
    const rows = rowsOf(exampleTable(), exampleWords());
    const found = (query: string) => findRows(rows, query).map(({ at }) => at);
    expect([found("kessler"), found("020 7946"), found("+44 20"), found("٧٩٤٦"), found("wedding"), found("zzz"), found("").length]).toEqual([[2], [1], [1], [1], [3], [], 6]);
  });
  it("comes out of the drawer whole, or not at all", () => {
    const bulk = { file: "a.csv", sheet: "", table: { head: ["phone"], rows: [["1"], [2]] }, mapping: { phone: 0, name: "x" }, country: "DE", words: "Hi", left: 3, quote: 0 };
    expect(readBulk(JSON.parse(JSON.stringify(bulk)))).toEqual({ ...bulk, table: { head: ["phone"], rows: [["1"], [""]] }, mapping: { phone: 0 } });
    for (const broken of [null, 3, { table: [] }, { table: { head: [] } }]) expect(readBulk(broken).table).toBeNull();
  });
});

describe("the list that goes out", () => {
  it("holds every row in its order, its link, what is wrong with it, and the columns nobody used", () => {
    const table = tableOf(parseTable("name,phone,row\nAna,+1 202 555 0143,7\nBen,202 555,8").cells);
    const mapping = guessColumns(table);
    const out = tableOf(parseTable(resultCsv(rowsOf(table, "Hi {name}", mapping), table, mapping)).cells);
    expect(out.head).toEqual([...resultHead, "row_2"]);
    expect(out.rows).toEqual([
      ["1", "Ana", "+1 202 555 0143", "US", "+12025550143", "valid", "Hi Ana", "https://wa.me/12025550143?text=Hi%20Ana", "", "7"],
      ["2", "Ben", "202 555", "US", "", "invalid", "Hi Ben", "", "This number looks too short.", "8"],
    ]);
  });
  it("becomes saved links with a folder", () => {
    const [ana] = rowsOf({ head: ["name", "phone", "country"], rows: [["Ana", "020 7946 0958", "GB"]] }, "Hi");
    expect(linkOf(ana, "Monday")).toMatchObject({ label: "Ana", country: "GB", digits: "442079460958", message: "Hi", url: "https://wa.me/442079460958?text=Hi", folder: "Monday" });
    expect(linkOf({ ...ana, folder: "Own" }, "Monday").folder).toBe("Own");
  });
});
