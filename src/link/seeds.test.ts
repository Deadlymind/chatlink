import { describe, expect, it } from "vitest";
import { buttonSeed, cardSeed, changed, classicWork, followed, fresh, isUntouched, readWork, shopName, shown, withClassic, type Work } from "./seeds";

/** What the classic design writes at the first look at its two pages, before anybody has done anything. */
const classicButton = {
  message: "Hello! I have a question.",
  color: "#1fa855",
  position: "right",
  size: "md",
  offset: 20,
  label: "Chat with us",
  showLabel: false,
  welcomeEnabled: true,
  agentName: "Support team",
  welcomeText: "Hi there 👋\nHow can we help you today?",
  welcomeDelay: 3,
  rememberDismiss: true,
  digits: "",
  phoneInput: "",
  country: "US",
};
const classicCard = { name: "Maria Santos", title: "Owner", company: "Santos Bakery", message: "Hi Maria! I'd like to place an order.", email: "", website: "", address: "", accent: "#1fa855", theme: "light", showQr: true, buttonText: "Message on WhatsApp", phoneInput: "", country: "US" };
const text = (value: object) => JSON.stringify(value);
const take = (now: Work, part: "button" | "card", value: object): Work => ({ ...now, ...withClassic(now, part, text(value), "US") });

describe("button and card of the classic design", () => {
  it("are nobody's work as long as nothing was changed there", () => {
    expect(classicWork("button", text(classicButton))).toBeNull();
    expect(classicWork("card", text(classicCard))).toBeNull();
    expect([null, "", "{", "5"].map((broken) => classicWork("button", broken))).toEqual([null, null, null, null]);
    expect(classicWork("button", text({ ...classicButton, phoneInput: "202 555 0143" }))).not.toBeNull();
    expect(classicWork("button", text({ ...classicButton, showLabel: true }))).not.toBeNull();
    // Written by the owner, although it reads like the example.
    expect(classicWork("card", text({ ...classicCard, edited: { name: true } }))).not.toBeNull();
  });

  it("look here the way they were left there", () => {
    const button = { ...classicButton, color: "#7c3aed", position: "left", size: "lg", offset: 44, label: "Frag uns", welcomeText: "Hallo!", welcomeDelay: 0, rememberDismiss: false, edited: { label: true, welcomeText: true } };
    const work = take(fresh, "button", button);
    expect(work.button).toMatchObject({ color: "#7c3aed", position: "left", size: "lg", offset: 44, label: "Frag uns", showLabel: false, welcomeText: "Hallo!", welcomeDelay: 0, rememberDismiss: false, own: null, team: false, hours: false });
    const card = take(fresh, "card", { ...classicCard, name: "Ana Grün", theme: "dark", showQr: false, accent: "#e11d48", website: "gruen.example" });
    expect(card.card).toMatchObject({ name: "Ana Grün", theme: "dark", showQr: false, accent: "#e11d48", website: "gruen.example", company: "Santos Bakery" });
  });

  it("bring their number: for everything when there is none yet, and otherwise only for themselves", () => {
    const first = take(fresh, "button", { ...classicButton, phoneInput: "020 7946 0958", country: "GB" });
    expect(first).toMatchObject({ phone: "020 7946 0958", country: "GB" });
    expect(first.button.own).toBeNull();
    // The same number once more needs no place of its own.
    expect(take(first, "card", { ...classicCard, phoneInput: "020 7946 0958", country: "GB" }).card.own).toBeNull();
    const other = take(first, "card", { ...classicCard, phoneInput: "0171 1234567", country: "DE" });
    expect(other).toMatchObject({ phone: "020 7946 0958", country: "GB" });
    expect(other.card.own).toEqual({ phone: "0171 1234567", country: "DE" });
  });
});

describe("the name above the chat", () => {
  it("is the business on the card, once somebody has written one", () => {
    const named = (patch: Partial<Work["card"]>) => shopName({ card: changed(cardSeed, patch) });
    expect(named({ company: "Blumen Grün" })).toBe("Blumen Grün");
    expect(named({ company: " ", name: "Ana Grün" })).toBe("Ana Grün");
    // Brought over from the classic design, which marks nothing.
    expect(shopName({ card: { ...cardSeed, company: "Blumen Grün" } })).toBe("Blumen Grün");
  });
  it("is never the example, and never what the owner calls a link", () => {
    const work: Work = { ...fresh, label: "Door sticker" };
    expect(shopName(work)).toBe("");
  });
});

describe("a saved link that is open and changed elsewhere", () => {
  const before = { id: "a", label: "Door", folder: "Shop", country: "GB", phoneInput: "020 7946 0958", digits: "442079460958", message: "Hello", url: "", createdAt: 1, updatedAt: 1 } as const;
  const open: Work = { ...fresh, country: "GB", phone: "020 7946 0958", words: { text: "Hello" }, label: "Door", folder: "Shop", editing: "a" };
  it("takes over the new name, folder, words and number", () => {
    expect(followed(open, before, { ...before, label: "Side door", folder: undefined })).toEqual({ label: "Side door", folder: "" });
    expect(followed(open, before, { ...before, message: "Bye", digits: "33199001234", phoneInput: "01 99 00 12 34", country: "FR" })).toEqual({ words: { text: "Bye" }, phone: "01 99 00 12 34", country: "FR" });
  });
  it("leaves what somebody is writing right now", () => {
    expect(followed({ ...open, label: "Front door", words: { text: "Hello there" } }, before, { ...before, label: "Side door", message: "Bye", folder: "Home" })).toEqual({ folder: "Home" });
    expect(followed(open, before, { ...before })).toEqual({});
  });
});
describe("work in the drawer", () => {
  it("knows its paper only when somebody has chosen one", () => {
    const paperIn = (paper: unknown) => readWork({ print: { kind: "tent", paper } }).print.paper;
    expect(["Letter", "A4", "A5", undefined].map(paperIn)).toEqual(["Letter", "A4", null, null]);
    expect(readWork({ print: { headline: "Ask Ana" } }).print).toMatchObject({ headline: "Ask Ana", line: null, kind: "sticker" });
  });
  it("comes back as it was, also when half of it is broken", () => {
    const work: Work = { ...fresh, phone: "020 7946 0958", country: "GB", words: { text: "Hi {name}", base: "Hi {name}", fills: { name: "Ana" } }, label: "Door", folder: "Shop", editing: "x" };
    expect(readWork(JSON.parse(text(work)))).toEqual({ ...work, button: { ...buttonSeed, edited: {} }, card: { ...cardSeed, edited: {} } });
    for (const broken of [null, 5, [], { words: 3, look: "x", print: [], button: { people: [null, 4], week: [1] }, card: { theme: "pink" }, country: "Atlantis" }]) {
      const read = readWork(broken);
      expect(read.country).toBeNull();
      expect([read.look, read.print, read.button.week, read.card.theme]).toEqual([fresh.look, fresh.print, buttonSeed.week, "light"]);
    }
  });
  it("knows what is still an example", () => {
    expect([isUntouched(fresh, "button"), isUntouched(fresh, "card")]).toEqual([true, true]);
    expect(isUntouched({ ...fresh, card: { ...cardSeed, name: "Ana" } }, "card")).toBe(false);
    expect(shown({ ...cardSeed, name: "" }, cardSeed, "name")).toBe("");
    expect(shown(cardSeed, cardSeed, "title")).toBe("Owner");
  });
});
