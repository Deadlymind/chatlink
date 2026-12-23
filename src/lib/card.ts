import { locale, rtl, t } from "@/i18n";
import { contrast } from "@/qr/colour";
import { drawQr, type QrLook, toSvg } from "@/qr/draw";
import { chatIcon, escapeHtml, isEmail, readableOn, safeColor, safeUrl } from "./html";
import { buildWaLink } from "./whatsapp";

/** A business card as one HTML file, and as an entry for the address book. */
export type CardSettings = {
  name: string;
  title: string;
  company: string;
  message: string;
  email: string;
  website: string;
  address: string;
  accent: string;
  theme: "light" | "dark";
  showQr: boolean;
  buttonText: string;
};
export type CardInput = CardSettings & { digits: string; displayPhone: string; look: QrLook };

/** Whoever calls a mobile in Mexico leaves out the 1 that WhatsApp still has in the number. */
const forCalls = (digits: string): string => `+${digits.replace(/^521(?=\d{10}$)/, "52")}`;

export function makeCard(card: CardInput): string {
  const accent = safeColor(card.accent, "#007a53");
  const onAccent = readableOn(accent);
  const dark = card.theme === "dark";
  const [paper, ink, soft, line] = dark ? ["#13201b", "#eef6f1", "#a9c0b5", "#33473e"] : ["#ffffff", "#14231d", "#4c6158", "#d8e2dc"];
  const ground = dark ? "#0b1512" : "#eef4f0";
  // An accent that hardly differs from the paper would hide the button.
  const [chat, onChat] = contrast(accent, paper) < 1.5 ? [ink, paper] : [accent, onAccent];
  const href = card.digits ? buildWaLink(card.digits, card.message) : "";
  const website = safeUrl(card.website);
  const email = isEmail(card.email) ? card.email.trim() : "";
  const qr = card.showQr && href ? drawQr(href, { ...card.look, margin: Math.max(2, card.look.margin) }) : null;
  const name = card.name.trim() || t("Your name");
  const roles = [card.title.trim(), card.company.trim()].filter(Boolean);
  const rows: string[] = [];
  const row = (label: string, value: string) => rows.push(`      <div><dt>${escapeHtml(t(label))}</dt><dd>${value}</dd></div>`);
  if (card.displayPhone) row("Phone", `<a dir="ltr" href="tel:${escapeHtml(forCalls(card.digits))}">${escapeHtml(card.displayPhone)}</a>`);
  if (email) row("Email", `<a dir="ltr" href="mailto:${escapeHtml(email)}">${escapeHtml(email)}</a>`);
  if (website) row("Web", `<a dir="ltr" href="${escapeHtml(website)}" target="_blank" rel="noopener">${escapeHtml(card.website.trim().replace(/^https?:\/\//i, "").replace(/\/$/, ""))}</a>`);
  if (card.address.trim()) row("Address", `<span dir="auto">${escapeHtml(card.address.trim())}</span>`);
  // Long names stay on the card: the letters shrink with the longest word and with the length.
  const longest = Math.max(...name.split(/\s+/).map((word) => Array.from(word).length));
  const size = Math.max(24, Math.min(46, Math.round(300 / Math.max(longest, 1) / 0.62), Math.round(1500 / Math.max(name.length, 1))));
  return `<!doctype html>
<html lang="${escapeHtml(locale())}" dir="${rtl() ? "rtl" : "ltr"}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="theme-color" content="${ground}">
<title>${escapeHtml(name)}${card.company.trim() ? `, ${escapeHtml(card.company.trim())}` : ""}</title>
<style>
*{box-sizing:border-box}
body{margin:0;min-height:100vh;display:grid;place-items:center;padding:24px 16px;background:${ground};color:${ink};font-family:ui-rounded,"SF Pro Rounded",system-ui,-apple-system,"Segoe UI",Roboto,Helvetica,Arial,sans-serif;line-height:1.45}
main{width:100%;max-width:400px;overflow-wrap:anywhere}
.name{position:relative;padding:32px 28px 30px;border-radius:28px;border-end-start-radius:0;background:${accent};color:${onAccent}}
.name::after{content:"";position:absolute;top:calc(100% - 1px);inset-inline-start:0;width:26px;height:26px;background:inherit;clip-path:${rtl() ? "polygon(0 0,100% 0,100% 100%)" : "polygon(0 0,100% 0,0 100%)"}}
h1{margin:0;font-size:${size}px;line-height:1.08;font-weight:800}
.name p{margin:12px 0 0;font-size:17px}
.name p+p{margin-top:0}
.rest{margin-top:36px;padding:24px 28px 28px;border-radius:28px;background:${paper}}
.chat{display:flex;align-items:center;justify-content:center;gap:10px;min-height:52px;padding:10px 20px;border-radius:26px;background:${chat};color:${onChat};font-size:17px;font-weight:700;text-decoration:none}
.chat svg{flex:none;width:22px;height:22px}
a:focus-visible{outline:3px solid ${ink};outline-offset:3px;border-radius:6px}
dl{margin:20px 0 0}
dl div{display:flex;gap:12px;padding:11px 0;border-top:1px solid ${line}}
dl div:first-child{border-top:0}
dt{flex:0 0 28%;color:${soft}}
dd{margin:0;min-width:0;white-space:pre-line}
dd a{color:inherit;text-underline-offset:3px}
.code{margin:20px 0 0;display:flex;align-items:center;gap:18px}
.code svg{flex:none;width:132px;height:132px;border-radius:14px${dark ? "" : `;border:1px solid ${line}`}}
.code p{margin:0;color:${soft}}
</style>
</head>
<body>
<main>
  <div class="name">
    <h1 dir="auto">${escapeHtml(name)}</h1>
${roles.map((role) => `    <p dir="auto">${escapeHtml(role)}</p>\n`).join("")}  </div>
  <div class="rest">
${href ? `    <a class="chat" href="${escapeHtml(href)}" target="_blank" rel="noopener">${chatIcon}<span dir="auto">${escapeHtml(card.buttonText.trim() || t("Message on WhatsApp"))}</span></a>\n` : ""}${rows.length ? `    <dl>\n${rows.join("\n")}\n    </dl>\n` : ""}${qr ? `    <div class="code">${toSvg(qr, 132, t("QR code for the WhatsApp link")).trim()}<p>${escapeHtml(t("Scan to start a chat"))}</p></div>\n` : ""}  </div>
</main>
</body>
</html>
`;
}

/** Commas, semicolons and line breaks mean something in this format. */
const guarded = (text: string) => text.trim().replace(/\\/g, "\\\\").replace(/\r?\n/g, "\\n").replace(/[,;]/g, (sign) => `\\${sign}`);
/** Lines may not be longer than 75 bytes; the rest goes on after a space. */
function folded(line: string): string {
  const out: string[] = [];
  let current = "";
  let size = 0;
  for (const sign of line) {
    const bytes = new TextEncoder().encode(sign).length;
    if (size + bytes > 74) {
      out.push(current);
      current = " ";
      size = 1;
    }
    current += sign;
    size += bytes;
  }
  return [...out, current].join("\r\n");
}

/** Letters that do not fall apart into a letter and its sign. */
const plainly: Record<string, string> = { ß: "ss", æ: "ae", œ: "oe", ø: "o", ł: "l", đ: "d", ı: "i" };

/** The name of the card's file. It becomes part of an address on the web, so it holds small Latin letters, digits and dashes only. */
export function cardFile(name: string): string {
  const plain = name
    .normalize("NFKD")
    .replace(/\p{M}+/gu, "")
    .toLowerCase()
    .replace(/[ßæœøłđı]/g, (letter) => plainly[letter])
    .replace(/[^a-z0-9]+/g, "-")
    .slice(0, 48)
    .replace(/^-+|-+$/g, "");
  return `${plain || "contact-card"}.html`;
}

/** vCard 3.0, which old and new address books read. */
export function makeContact(card: CardInput): string {
  const name = card.name.trim() || card.company.trim() || t("Your name");
  const words = name.split(/\s+/);
  const last = words.length > 1 ? words[words.length - 1] : "";
  const first = words.length > 1 ? words.slice(0, -1).join(" ") : name;
  const website = safeUrl(card.website);
  const lines = ["BEGIN:VCARD", "VERSION:3.0", `N:${guarded(last)};${guarded(first)};;;`, `FN:${guarded(name)}`];
  if (card.company.trim()) lines.push(`ORG:${guarded(card.company)}`);
  if (card.title.trim()) lines.push(`TITLE:${guarded(card.title)}`);
  if (card.digits) lines.push(`TEL;TYPE=CELL:${forCalls(card.digits)}`);
  if (isEmail(card.email)) lines.push(`EMAIL:${card.email.trim()}`);
  if (website) lines.push(`URL:${website}`);
  if (card.address.trim()) lines.push(`ADR:;;${guarded(card.address)};;;;`);
  if (card.digits) lines.push(`X-SOCIALPROFILE;TYPE=whatsapp:${buildWaLink(card.digits, card.message)}`);
  return `${[...lines, "END:VCARD"].map(folded).join("\r\n")}\r\n`;
}
