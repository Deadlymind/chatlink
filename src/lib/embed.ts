import { locale, rtl, t } from "@/i18n";
import { buildWaLink } from "./whatsapp";
import { CHAT_ICON_SVG, escapeHtml, readableTextOn, safeColor } from "./html";

export type ButtonPosition = "right" | "left";
export type ButtonSize = "sm" | "md" | "lg";

export type ButtonConfig = {
  digits: string;
  message: string;
  color: string;
  position: ButtonPosition;
  size: ButtonSize;
  offset: number;
  label: string;
  showLabel: boolean;
  welcomeEnabled: boolean;
  agentName: string;
  welcomeText: string;
  welcomeDelay: number;
  rememberDismiss: boolean;
};

export const DEFAULT_BUTTON: ButtonConfig = {
  digits: "",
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
};

const SIZES: Record<ButtonSize, { box: number; icon: number; font: number }> = {
  sm: { box: 48, icon: 24, font: 14 },
  md: { box: 56, icon: 28, font: 15 },
  lg: { box: 64, icon: 32, font: 16 },
};

export type EmbedCode = { html: string; css: string; js: string; full: string; href: string };

export function generateEmbed(cfg: ButtonConfig): EmbedCode {
  const color = safeColor(cfg.color, DEFAULT_BUTTON.color);
  const fg = readableTextOn(color);
  const size = SIZES[cfg.size];
  const offset = Math.max(0, Math.min(120, Math.round(cfg.offset)));
  const side = cfg.position === "left" ? "left" : "right";
  const align = (side === "left") !== rtl() ? "flex-start" : "flex-end";
  const href = cfg.digits ? buildWaLink(cfg.digits, cfg.message) : "https://wa.me/";
  const label = cfg.label.trim() || t("Chat on WhatsApp");
  const withLabel = cfg.showLabel && cfg.label.trim().length > 0;
  const delayMs = Math.max(0, Math.min(60, cfg.welcomeDelay)) * 1000;

  const css = `.clk-wrap{overflow-wrap:anywhere;max-width:calc(100vw - ${offset * 2}px);position:fixed;bottom:${offset}px;${side}:${offset}px;z-index:2147483000;display:flex;flex-direction:column;align-items:${align};gap:12px;pointer-events:none;font-family:system-ui,-apple-system,"Segoe UI",Roboto,Helvetica,Arial,sans-serif;line-height:1.4}
.clk-btn{pointer-events:auto;display:inline-flex;align-items:center;justify-content:center;gap:10px;max-width:100%;box-sizing:border-box;min-height:${size.box}px;min-width:${size.box}px;padding:0 ${withLabel ? Math.round(size.box / 3) : 0}px;border-radius:${size.box}px;background:${color};color:${fg};text-decoration:none;font-size:${size.font}px;font-weight:600;box-shadow:0 8px 24px rgba(0,0,0,.18),0 2px 6px rgba(0,0,0,.12);transition:transform .2s ease,box-shadow .2s ease}
.clk-btn:hover{transform:translateY(-2px);box-shadow:0 12px 28px rgba(0,0,0,.22),0 3px 8px rgba(0,0,0,.14)}
.clk-btn:focus-visible{outline:3px solid ${color};outline-offset:3px}
.clk-btn svg{width:${size.icon}px;height:${size.icon}px;flex:none}
.clk-bubble{position:relative;max-width:min(280px,calc(100vw - ${offset * 2 + 8}px));box-sizing:border-box;padding:12px 14px;padding-inline-end:32px;border-radius:14px;background:#fff;color:#111b21;font-size:14px;box-shadow:0 8px 28px rgba(0,0,0,.16);cursor:pointer;opacity:0;transform:translateY(8px);transition:opacity .25s ease,transform .25s ease;pointer-events:none}
.clk-bubble.clk-show{opacity:1;transform:none;pointer-events:auto}
.clk-bubble strong{display:block;margin-bottom:2px;font-size:13px;color:${color === "#ffffff" ? "#111b21" : color}}
.clk-bubble p{margin:0;white-space:pre-line}
.clk-close{position:absolute;top:4px;inset-inline-end:6px;width:24px;height:24px;border:0;border-radius:50%;background:transparent;color:#667781;font-size:18px;line-height:1;cursor:pointer}
.clk-close:hover{background:#f0f2f5}
@media (prefers-reduced-motion:reduce){.clk-btn,.clk-bubble{transition:none}}
@media print{.clk-wrap{display:none}}`;

  const bubble = cfg.welcomeEnabled
    ? `  <div class="clk-bubble" id="clk-bubble" role="status">
    <button type="button" class="clk-close" id="clk-close" aria-label="${escapeHtml(t("Close message"))}">&times;</button>
${cfg.agentName.trim() ? `    <strong dir="auto">${escapeHtml(cfg.agentName.trim())}</strong>\n` : ""}    <p dir="auto">${escapeHtml(cfg.welcomeText.trim())}</p>
  </div>
`
    : "";

  const html = `<div class="clk-wrap" id="clk-wrap" lang="${escapeHtml(locale())}" dir="${rtl() ? "rtl" : "ltr"}">
${bubble}  <a class="clk-btn" href="${escapeHtml(href)}" target="_blank" rel="noopener noreferrer" aria-label="${escapeHtml(label)}">
    ${CHAT_ICON_SVG}${withLabel ? `\n    <span dir="auto">${escapeHtml(cfg.label.trim())}</span>` : ""}
  </a>
</div>`;

  const js = cfg.welcomeEnabled
    ? `(function(){
  var b=document.getElementById("clk-bubble"),c=document.getElementById("clk-close"),a=document.querySelector("#clk-wrap .clk-btn");
  if(!b||!a)return;
  var k="clk-dismissed";
  function seen(){try{return ${cfg.rememberDismiss ? "sessionStorage.getItem(k)===\"1\"" : "false"}}catch(e){return false}}
  if(!seen())setTimeout(function(){b.classList.add("clk-show")},${delayMs});
  c.addEventListener("click",function(e){e.stopPropagation();b.classList.remove("clk-show");try{sessionStorage.setItem(k,"1")}catch(e){}});
  b.addEventListener("click",function(){window.open(a.href,"_blank","noopener")});
})();`
    : "";

  const full = `<!-- ${escapeHtml(t("WhatsApp chat button · generated with ChatLink (no tracking, no external requests)"))} -->
<style>
${css}
</style>
${html}${js ? `\n<script>\n${js}\n</script>` : ""}`;

  return { html, css, js, full, href };
}

/** Wrap the embed in a demo page for the live iframe preview. */
export function previewDocument(embed: string, dark: boolean): string {
  const bg = dark ? "#0f1416" : "#f6f7f9";
  const fg = dark ? "#d5dde0" : "#1f2933";
  const block = dark ? "#1c2427" : "#e6e9ee";
  return `<!doctype html><html lang="${escapeHtml(locale())}" dir="${rtl() ? "rtl" : "ltr"}"><head><meta charset="utf-8"><title>${escapeHtml(t("Website button preview"))}</title><meta name="viewport" content="width=device-width,initial-scale=1">
<style>body{margin:0;min-height:100vh;background:${bg};color:${fg};font-family:system-ui,sans-serif}
.nav{display:flex;justify-content:space-between;align-items:center;padding:16px 20px}
.logo{width:90px;height:14px;border-radius:7px;background:${block}}.links{display:flex;gap:10px}.links i{width:40px;height:10px;border-radius:5px;background:${block}}
.hero{padding:28px 20px}.h{height:22px;width:70%;border-radius:8px;background:${block};margin-bottom:12px}.p{height:10px;border-radius:5px;background:${block};margin:8px 0}
.grid{display:grid;grid-template-columns:repeat(3,1fr);gap:12px;padding:0 20px}.grid div{height:80px;border-radius:12px;background:${block}}</style></head>
<body><div class="nav"><div class="logo"></div><div class="links"><i></i><i></i><i></i></div></div>
<div class="hero"><div class="h"></div><div class="p" style="width:90%"></div><div class="p" style="width:75%"></div><div class="p" style="width:60%"></div></div>
<div class="grid"><div></div><div></div><div></div></div>
${embed}
</body></html>`;
}
