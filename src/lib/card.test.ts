import { describe, expect, it } from "vitest";
import { defaultLook } from "@/qr/draw";
import { cardFile, type CardInput, makeCard, makeContact } from "./card";

const card: CardInput = {
  name: "Maria Santos",
  title: "Owner",
  company: "Santos, Bakery; Sons",
  message: "Hi Maria!",
  email: "maria@santos.example",
  website: "santos.example/menu",
  address: "12 Oven Lane\nAshford",
  accent: "#1fa855",
  theme: "light",
  showQr: true,
  buttonText: "Message on WhatsApp",
  digits: "442079460958",
  displayPhone: "+44 20 7946 0958",
  look: defaultLook,
};
/** Long lines of an address book entry go on after a line break and a blank. */
const unfolded = (text: string) => text.replace(/\r\n /g, "").trimEnd().split("\r\n");

describe("the number of the card", () => {
  it("is for calls without the 1 of Mexico, and for WhatsApp with it", () => {
    const mexican = { ...card, digits: "5215512345678", displayPhone: "+52 1 55 1234 5678" };
    expect(makeCard(mexican)).toContain('href="tel:+525512345678"');
    expect(makeCard(mexican)).toContain('href="https://wa.me/5215512345678');
    expect(unfolded(makeContact(mexican))).toContain("TEL;TYPE=CELL:+525512345678");
  });
});

describe("the entry for the address book", () => {
  it("says who, where and how, with the signs of the format guarded", () => {
    expect(unfolded(makeContact(card))).toEqual([
      "BEGIN:VCARD",
      "VERSION:3.0",
      "N:Santos;Maria;;;",
      "FN:Maria Santos",
      "ORG:Santos\\, Bakery\\; Sons",
      "TITLE:Owner",
      "TEL;TYPE=CELL:+442079460958",
      "EMAIL:maria@santos.example",
      "URL:https://santos.example/menu",
      "ADR:;;12 Oven Lane\\nAshford;;;;",
      "X-SOCIALPROFILE;TYPE=whatsapp:https://wa.me/442079460958?text=Hi%20Maria%21",
      "END:VCARD",
    ]);
  });
  it("keeps every line under 75 bytes without cutting a letter in two", () => {
    const text = makeContact({ ...card, company: "Bäckerei Müller 🥐 ".repeat(12) });
    const lines = text.split("\r\n");
    expect(Math.max(...lines.map((line) => new TextEncoder().encode(line).length))).toBeLessThanOrEqual(75);
    expect(unfolded(text)).toContain(`ORG:${"Bäckerei Müller 🥐 ".repeat(12).trim()}`);
  });
  it("leaves out what is no address", () => {
    const text = makeContact({ ...card, email: "maria at santos", website: "javascript:alert(1)", digits: "" });
    expect(text).not.toMatch(/EMAIL|URL|TEL|SOCIAL/);
  });
});

describe("the page", () => {
  it("has a file name that works in every address", () => {
    expect(["Ana Grün", "  ", "Bäckerei Groß & Söhne", "مخبز", "Łódź 24/7", "Ana?.html"].map(cardFile)).toEqual(["ana-grun.html", "contact-card.html", "backerei-gross-sohne.html", "contact-card.html", "lodz-24-7.html", "ana-html.html"]);
  });
  it("is one file that loads nothing and carries nothing of ours", () => {
    const page = makeCard(card);
    expect(page).toContain('href="https://wa.me/442079460958?text=Hi%20Maria%21"');
    expect(page).toContain('href="tel:+442079460958"');
    expect(page).toContain('href="mailto:maria@santos.example"');
    expect(page).not.toMatch(/deadlymind|<script|<link|<img|url\(|cookie/i);
  });
  it("shows whatever somebody writes as text", () => {
    const nasty = '<img src=x onerror="alert(1)">';
    const page = makeCard({ ...card, name: nasty, title: nasty, company: nasty, address: nasty, buttonText: nasty, website: `https://x.example/"onclick="alert(1)` });
    expect(page).not.toMatch(/<img|"onclick=/);
  });
  it("goes without a code when there is no number, and without the parts that are empty", () => {
    const page = makeCard({ ...card, digits: "", displayPhone: "", email: "", website: "", address: "", title: " ", company: "" });
    expect(page).not.toMatch(/wa\.me|<dl>|<svg[^>]*width="132"/);
    expect(page).toContain("Maria Santos");
  });
});
