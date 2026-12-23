import { describe, expect, it } from "vitest";
import { type Entry, crc32, namer, unzip, zip } from "./zip";
import { NotReadable, readWorkbook } from "./workbook";

const bytes = (text: string) => new TextEncoder().encode(text);
const archive = (parts: Record<string, string>) => zip(Object.entries(parts).map(([name, text]): Entry => ({ name, bytes: bytes(text) })), new Date(2026, 0, 2, 3, 4, 6)).arrayBuffer();

/** A workbook as Excel writes it: shared texts, numbers, a day, a hidden sheet, and a row that is left out. */
const excel = () =>
  archive({
    "xl/workbook.xml": '<workbook xmlns:r="x"><workbookPr/><sheets><sheet name="Old" sheetId="1" state="hidden" r:id="rId9"/><sheet name="Kunden &amp; Co" sheetId="2" r:id="rId1"/></sheets></workbook>',
    "xl/_rels/workbook.xml.rels": '<Relationships><Relationship Id="rId1" Type="t" Target="worksheets/sheet1.xml"/></Relationships>',
    "xl/sharedStrings.xml": '<sst><si><t>Name</t></si><si><t xml:space="preserve">Phone</t></si><si><r><t>Ana </t></r><r><t>Gr&#252;n</t></r><rPh><t>x</t></rPh></si></sst>',
    "xl/styles.xml": '<styleSheet><numFmts count="1"><numFmt numFmtId="164" formatCode="dd/mm/yyyy"/></numFmts><cellXfs count="2"><xf numFmtId="0"/><xf numFmtId="164"/></cellXfs></styleSheet>',
    "xl/worksheets/sheet1.xml":
      '<worksheet><sheetData><row r="1"><c r="A1" t="s"><v>0</v></c><c r="B1" t="s"><v>1</v></c><c r="D1" t="inlineStr"><is><t>Day</t></is></c></row>' +
      '<row r="3"><c r="A3" t="s"><v>2</v></c><c r="B3"><v>4.91711234567E11</v></c><c r="C3" t="b"><v>1</v></c><c r="D3" s="1"><v>46023</v></c></row></sheetData></worksheet>',
  });

describe("workbooks", () => {
  it("reads Excel files: texts, long numbers in full, days, and only the sheets one sees", async () => {
    expect(await readWorkbook(await excel())).toEqual([{ name: "Kunden & Co", cells: [["Name", "Phone", "", "Day"], [], ["Ana Grün", "491711234567", "TRUE", "2026-01-01"]] }]);
  });

  it("reads OpenDocument files, with their repeated cells and blanks", async () => {
    const cell = (text: string) => `<table:table-cell office:value-type="string"><text:p>${text}</text:p></table:table-cell>`;
    const file = await archive({
      "content.xml":
        `<office:document-content><table:table table:name="One"><table:table-row>${cell("Name")}${cell("Phone")}<table:table-cell table:number-columns-repeated="1022"/></table:table-row>` +
        `<table:table-row>${cell('Ana<text:s text:c="3"/>Grün')}<table:table-cell office:value-type="float" office:value="491711234567"><text:p>4,92E+11</text:p></table:table-cell></table:table-row>` +
        `<table:table-row table:number-rows-repeated="2">${cell("Oak &amp; Son")}${cell("a<text:line-break/>b")}</table:table-row><table:table-row table:number-rows-repeated="1048570"><table:table-cell table:number-columns-repeated="1024"/></table:table-row></table:table></office:document-content>`,
    });
    const [{ name, cells }] = await readWorkbook(file);
    expect(name).toBe("One");
    expect(cells.filter((row) => row.length)).toEqual([["Name", "Phone"], ["Ana   Grün", "491711234567"], ["Oak & Son", "a\nb"], ["Oak & Son", "a\nb"]]);
  });

  it("says no to anything else", async () => {
    await expect(readWorkbook(bytes("name,phone").buffer as ArrayBuffer)).rejects.toThrow(NotReadable);
    await expect(readWorkbook(await archive({ "word/document.xml": "<x/>" }))).rejects.toThrow(NotReadable);
    expect(unzip(bytes("PK").buffer as ArrayBuffer)).toBeNull();
  });
});

describe("archives", () => {
  it("counts the check sum of the standard", () => expect(crc32(bytes("123456789"))).toBe(0xcbf43926));

  it("holds what was put in, under names that work everywhere", async () => {
    const file = await archive({ "Grüße.txt": "hello", "b/empty": "" });
    const parts = unzip(file);
    expect([...(parts?.keys() ?? [])]).toEqual(["Grüße.txt", "b/empty"]);
    expect(await parts?.get("Grüße.txt")?.()).toBe("hello");
    const view = new DataView(file);
    // Signature, UTF-8 names, and the time: 2 January 2026, 3:04:06, as MS-DOS writes it.
    expect([view.getUint32(0, true), view.getUint16(6, true) & 0x800, view.getUint16(10, true), view.getUint16(12, true)]).toEqual([0x04034b50, 0x800, (3 << 11) | (4 << 5) | 3, ((2026 - 1980) << 9) | (1 << 5) | 2]);
  });

  it("never uses a name twice", () => {
    const name = namer();
    expect([name("a.png"), name("a.png"), name("A.png"), name("b"), name("a.png")]).toEqual(["a.png", "a-2.png", "A-3.png", "b", "a-4.png"]);
  });
});
