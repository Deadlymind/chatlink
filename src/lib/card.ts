import { locale, rtl, t } from "@/i18n";
import { buildWaLink } from "./whatsapp";
import { CHAT_ICON_SVG, escapeHtml, readableTextOn, safeColor, safeUrl } from "./html";
import { toSvgString } from "./qr";

export type CardConfig = {
  name: string;
  title: string;
  company: string;
  digits: string;
  displayPhone: string;
  message: string;
  email: string;
  website: string;
  address: string;
  accent: string;
  theme: "light" | "dark";
  showQr: boolean;
  buttonText: string;
};

export const DEFAULT_CARD: CardConfig = {
  name: "Maria Santos",
  title: "Owner",
  company: "Santos Bakery",
  digits: "",
  displayPhone: "",
  message: "Hi Maria! I'd like to place an order.",
  email: "",
  website: "",
  address: "",
  accent: "#1fa855",
  theme: "light",
  showQr: true,
  buttonText: "Message on WhatsApp",
};

function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  // Take whole characters, so a name that starts with an emoji does not give half of one.
  const first = (s?: string) => (s ? [...s][0] : "");
  return (first(parts[0]) + (parts.length > 1 ? first(parts[parts.length - 1]) : "")).toUpperCase() || "?";
}

export function generateCard(cfg: CardConfig): string {
  const accent = safeColor(cfg.accent, DEFAULT_CARD.accent);
  const onAccent = readableTextOn(accent);
  const dark = cfg.theme === "dark";
  const bg = dark ? "#0b141a" : "#f0f2f5";
  const card = dark ? "#16212a" : "#ffffff";
  const fg = dark ? "#e9edef" : "#111b21";
  const muted = dark ? "#8696a0" : "#54656f";
  const border = dark ? "#26343d" : "#e5e7eb";
  const href = cfg.digits ? buildWaLink(cfg.digits, cfg.message) : "";
  const site = cfg.website.trim();
  const website = site ? safeUrl(/^[a-z][a-z0-9+.-]*:\/\//i.test(site) ? site : `https://${site}`) : null;
  const email = /^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/.test(cfg.email.trim()) ? cfg.email.trim() : "";
  const qr = cfg.showQr && href
    ? toSvgString(href, { foreground: "#0b141a", background: "#ffffff", margin: 2, errorCorrection: "M" }, 132)
    : null;
  const name = cfg.name.trim() || t("Your name");
  const subtitle = [cfg.title.trim(), cfg.company.trim()].filter(Boolean).join(" · ");

  const rows: string[] = [];
  if (cfg.displayPhone) rows.push(`<li><span>${escapeHtml(t("Phone"))}</span><a dir="ltr" href="tel:+${escapeHtml(cfg.digits)}">${escapeHtml(cfg.displayPhone)}</a></li>`);
  if (email) rows.push(`<li><span>${escapeHtml(t("Email"))}</span><a dir="ltr" href="mailto:${escapeHtml(email)}">${escapeHtml(email)}</a></li>`);
  if (website) rows.push(`<li><span>${escapeHtml(t("Web"))}</span><a dir="ltr" href="${escapeHtml(website)}" target="_blank" rel="noopener noreferrer">${escapeHtml(site.replace(/^https?:\/\//i, "").replace(/\/$/, ""))}</a></li>`);
  if (cfg.address.trim()) rows.push(`<li><span>${escapeHtml(t("Address"))}</span><p dir="auto">${escapeHtml(cfg.address.trim())}</p></li>`);

  return `<!doctype html>
<html lang="${escapeHtml(locale())}" dir="${rtl() ? "rtl" : "ltr"}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${escapeHtml(name)}${cfg.company.trim() ? ` – ${escapeHtml(cfg.company.trim())}` : ""}</title>
<style>
*{box-sizing:border-box}
body{margin:0;min-height:100vh;display:grid;place-items:center;padding:24px;background:${bg};color:${fg};font-family:system-ui,-apple-system,"Segoe UI",Roboto,Helvetica,Arial,sans-serif}
.card{overflow-wrap:anywhere;min-width:0;width:100%;max-width:360px;background:${card};border:1px solid ${border};border-radius:20px;overflow:hidden;box-shadow:0 10px 30px rgba(0,0,0,${dark ? ".4" : ".08"})}
.top{height:72px;background:${accent}}
.body{padding:0 24px 24px;text-align:center}
.avatar{width:84px;height:84px;margin:-42px auto 12px;border-radius:50%;display:grid;place-items:center;background:${card};border:4px solid ${card};box-shadow:0 0 0 2px ${accent};font-size:28px;font-weight:700;color:${accent}}
h1{margin:0;font-size:22px;line-height:1.25}
.sub{margin:4px 0 0;color:${muted};font-size:14px}
.cta{display:flex;align-items:center;justify-content:center;gap:10px;margin:20px 0 4px;padding:13px 16px;border-radius:12px;background:${accent};color:${onAccent};font-weight:600;text-decoration:none}
.cta svg{flex:none;width:20px;height:20px}
.cta:hover{filter:brightness(1.05)}
ul{list-style:none;margin:18px 0 0;padding:0;text-align:start;border-top:1px solid ${border}}
li{display:flex;gap:12px;padding:10px 0;border-bottom:1px solid ${border};font-size:14px}
li span{flex:0 0 32%;color:${muted}}
li a{color:${fg};text-decoration:none;word-break:break-word}
li a:hover{text-decoration:underline}
li p{margin:0;white-space:pre-line}
.qr{margin-top:18px}
.qr svg{width:132px;height:132px;border-radius:10px;border:1px solid ${border}}
.qr small{display:block;margin-top:6px;color:${muted};font-size:12px}
</style>
</head>
<body>
<main class="card">
  <div class="top"></div>
  <div class="body">
    <div class="avatar" aria-hidden="true">${escapeHtml(initials(name))}</div>
    <h1 dir="auto">${escapeHtml(name)}</h1>
${subtitle ? `    <p class="sub" dir="auto">${escapeHtml(subtitle)}</p>\n` : ""}${href ? `    <a class="cta" href="${escapeHtml(href)}" target="_blank" rel="noopener noreferrer">${CHAT_ICON_SVG}<span dir="auto">${escapeHtml(cfg.buttonText.trim() || t("Message on WhatsApp"))}</span></a>\n` : ""}${rows.length ? `    <ul>\n      ${rows.join("\n      ")}\n    </ul>\n` : ""}${qr ? `    <div class="qr">${qr}<small>${escapeHtml(t("Scan to start a chat"))}</small></div>\n` : ""}  </div>
</main>
</body>
</html>`;
}
