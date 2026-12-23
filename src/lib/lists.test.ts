import { describe, expect, it } from "vitest";
import { letterOf, parseTable, safeCell, separatorOf, tableOf, textOf, toCsv } from "./csv";
import { analyzePhone } from "./phone";
import { guessColumns, makeRows, stateOf, worstFirst } from "./rows";

const table = (text: string) => tableOf(parseTable(text).cells);
const rowsOf = (text: string, message = "", country = "US") => {
  const list = table(text);
  return makeRows(list, { mapping: guessColumns(list), country, message, analyze: analyzePhone });
};

describe("reading tables", () => {
  it("finds the separator and keeps what stands in quotation marks", () => {
    expect(separatorOf("a;b;c\n1,5;2,5;3")).toBe(";");
    expect(separatorOf("a\tb\n1\t2")).toBe("\t");
    expect(separatorOf('"Oak, old",1\n"Beech, big",2')).toBe(",");
    expect(parseTable('name,words\r\n"Oak, old","say ""hi""\nplease"\r\n').cells).toEqual([["name", "words"], ["Oak, old", 'say "hi"\nplease']]);
  });
  it("tells where a quotation mark is never closed", () => expect(parseTable('a,b\n1,2\n"open,3\n4,5').open).toBe(3));
  it("reads what old and new spreadsheets write", () => {
    const wide = (text: string, little: boolean) => {
      const view = new DataView(new ArrayBuffer(2 + text.length * 2));
      view.setUint16(0, 0xfeff, little);
      Array.from(text).forEach((sign, at) => view.setUint16(2 + at * 2, sign.charCodeAt(0), little));
      return view.buffer;
    };
    expect(textOf(wide("Grün", true))).toBe("Grün");
    expect(textOf(wide("Grün", false))).toBe("Grün");
    expect(textOf(new TextEncoder().encode("Grün").buffer as ArrayBuffer)).toBe("Grün");
    // One byte for each letter: ü is FC, and 80 is the euro.
    expect(textOf(new Uint8Array([0x47, 0x72, 0xfc, 0x6e, 0x80]).buffer)).toBe("Grün€");
  });
  it("takes the first line for headings only when it is one", () => {
    expect(table("+1 202 555 0143,Ana\n+1 202 555 0144,Ben")).toEqual({ head: ["A", "B"], rows: [["+1 202 555 0143", "Ana"], ["+1 202 555 0144", "Ben"]] });
    expect(table("phone,name,name\n1,2").head).toEqual(["phone", "name", "name 2"]);
    expect([letterOf(0), letterOf(25), letterOf(26), letterOf(701), letterOf(702)]).toEqual(["A", "Z", "AA", "ZZ", "AAA"]);
  });
});

describe("writing tables", () => {
  it("lets no cell become a formula, and reads its own files back unchanged", () => {
    expect(["=1+1", "+44 20 7946 0958", "+cmd|x", "-5", "@SUM", "plain"].map(safeCell)).toEqual(["'=1+1", "+44 20 7946 0958", "'+cmd|x", "'-5", "'@SUM", "plain"]);
    const head = ["name", "phone", "words"];
    const rows = [["=evil()", "+44 20 7946 0958", 'She said "hi",\nthen left; 👋'], ["-", "", " "]];
    const text = toCsv(head, rows);
    expect(text.startsWith("\uFEFF")).toBe(true);
    expect(table(text)).toEqual({ head, rows: [rows[0], ["-", "", ""]] });
  });
});

describe("one link for every row", () => {
  it("fills gaps from the columns, whatever they are called, and tells which stay open", () => {
    const [ana, ben] = rowsOf("Customer;Mobile;Order no\nAna;+1 202 555 0143;77\nBen;+1 202 555 0144;", "Hi {name}, order {order_no} is ready.");
    expect(ana).toMatchObject({ name: "Ana", message: "Hi Ana, order 77 is ready.", url: "https://wa.me/12025550143?text=Hi%20Ana%2C%20order%2077%20is%20ready%2E", doubts: [], fault: null });
    expect(ben.message).toBe("Hi Ben, order {order_no} is ready.");
    expect(ben.doubts).toEqual([{ text: "There is still a gap to fill: {gap}", values: { gap: "{order_no}" } }]);
  });
  it("reads each number for the country of its row", () => {
    const rows = rowsOf("phone,country\n020 7946 0958,GB\n0171 1234567,Germany\n01 99 00 12 34,+33\n202 555 0143,\n0171 1234567,Atlantis\n+49 171 1234567,Atlantis");
    expect(rows.map(({ phone }) => phone.digits).slice(0, 4)).toEqual(["442079460958", "491711234567", "33199001234", "12025550143"]);
    expect(rows[4].fault ?? rows[4].doubts[0]).toBeTruthy();
    expect(rows[5].doubts.map(({ text }) => text)).toEqual(["The same number as in row {row}."]);
  });
  it("asks to look twice at mobiles in Argentina without their 9", () => {
    const rows = rowsOf("name,phone\nLu,11 2345-6789\nMa,9 11 2345-6789\n", "", "AR");
    expect(rows.map(({ doubts }) => doubts.length)).toEqual([1, 0]);
    expect(rows.map(({ url }) => url)).toEqual(["https://wa.me/541123456789", "https://wa.me/5491123456789"]);
  });
  it("puts faults first, then doubts, then the rest in their order", () => {
    const rows = rowsOf("name,phone\nfine,+1 202 555 0143\nshort,202 555\ntwice,+1 202 555 0143\nnone,\nalso fine,+1 202 555 0145");
    expect(rows.map(stateOf)).toEqual(["fine", "fault", "check", "fault", "fine"]);
    expect(worstFirst(rows).map(({ name }) => name)).toEqual(["short", "none", "twice", "fine", "also fine"]);
    expect(rows[3].fault?.text).toBe("Missing number");
    expect(rows.filter(({ url }) => url)).toHaveLength(3);
  });
  it("gives no link to a number that a spreadsheet has ruined, or to two numbers in one cell", () => {
    const rows = rowsOf('phone\n4.47912E+11\n"0171 1234567, 030 123456"\n491711234567.0', "", "DE");
    expect(rows.map(({ url }) => url)).toEqual(["", "", "https://wa.me/491711234567"]);
  });
  it("takes numbers out of a column of links", () => {
    expect(rowsOf("name,phone\nAna,https://wa.me/442079460958?text=Hi\nBen,https://api.whatsapp.com/send?phone=%2B442079460958").map(({ phone }) => phone.digits)).toEqual(["442079460958", "442079460958"]);
  });
  it("finds the numbers without any heading", () => {
    expect(guessColumns(table("Ana,+1 202 555 0143\nBen,+1 202 555 0144")).phone).toBe(1);
    expect(guessColumns({ head: ["Kontakt", "Handy", "Land"], rows: [] })).toEqual({ phone: 1, country: 2 });
    expect(guessColumns(table("fruit,taste\napple,sweet")).phone).toBeUndefined();
  });
});
