import { locale, rtl, t } from "@/i18n";
import { chatIcon, escapeHtml, initials, readableAs, readableOn, safeColor } from "./html";
import { isZone, spansOf, type Week } from "./hours";
import { buildWaLink } from "./whatsapp";

/** The button for somebody's website: a few lines of HTML, CSS and script that need nothing else. */
export type Person = { name: string; role: string; country: string | null; phone: string; message: string };
export type ButtonSettings = {
  color: string;
  position: "right" | "left";
  size: "sm" | "md" | "lg";
  offset: number;
  label: string;
  showLabel: boolean;
  welcomeEnabled: boolean;
  agentName: string;
  welcomeText: string;
  welcomeDelay: number;
  rememberDismiss: boolean;
  /** Several people to choose from instead of one number. */
  team: boolean;
  people: Person[];
  hours: boolean;
  zone: string;
  week: Week;
  /** What it says outside the opening hours. {day} and {time} become the next opening. */
  away: string;
  /** Show nothing at all outside the opening hours. */
  hideClosed: boolean;
};

/** A person whose number has been read; without digits there is no link. */
export type Reachable = { name: string; role: string; digits: string; message: string };
export type EmbedInput = ButtonSettings & { digits: string; message: string; reachable: readonly Reachable[] };
export type Embed = { html: string; css: string; js: string; full: string; href: string };

const sizes = { sm: { box: 48, icon: 24, font: 14 }, md: { box: 56, icon: 28, font: 15 }, lg: { box: 64, icon: 32, font: 16 } } as const;
const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, Number.isFinite(value) ? value : low));

/** A value inside the script: nothing in it can close the script element or break a line. */
const inScript = (value: unknown): string => JSON.stringify(value).replace(/[<>\u2028\u2029]/g, (sign) => `\\u${sign.charCodeAt(0).toString(16).padStart(4, "0")}`);

function styles(input: EmbedInput, withLabel: boolean): string {
  const color = safeColor(input.color, "#007a53");
  const on = readableOn(color);
  const size = sizes[input.size];
  const offset = Math.round(clamp(input.offset, 0, 120));
  const side = input.position === "left" ? "left" : "right";
  const align = (side === "left") !== rtl() ? "flex-start" : "flex-end";
  const out = [
    `.clk-wrap{position:fixed;bottom:${offset}px;${side}:${offset}px;z-index:2147483000;display:flex;flex-direction:column;align-items:${align};gap:16px;max-width:calc(100vw - ${offset * 2}px);pointer-events:none;overflow-wrap:anywhere;font-family:system-ui,-apple-system,"Segoe UI",Roboto,Helvetica,Arial,sans-serif;line-height:1.4}`,
    `.clk-wrap[hidden]{display:none}`,
    `.clk-btn{pointer-events:auto;display:inline-flex;align-items:center;justify-content:center;gap:10px;box-sizing:border-box;max-width:100%;min-width:${size.box}px;min-height:${size.box}px;padding:0 ${withLabel ? Math.round(size.box / 3) : 0}px;border-radius:${size.box}px;background:${color};color:${on};font-size:${size.font}px;font-weight:600;text-decoration:none;cursor:pointer;list-style:none;box-shadow:0 2px 10px rgba(0,0,0,.24)}`,
    `.clk-btn:focus-visible,.clk-bubble a:focus-visible,.clk-close:focus-visible,.clk-panel a:focus-visible{outline:3px solid #111b21;outline-offset:2px;box-shadow:0 0 0 2px #fff}`,
    `.clk-btn svg{flex:none;width:${size.icon}px;height:${size.icon}px}`,
  ];
  const tail = side === "left" ? "left:0;clip-path:polygon(0 0,100% 0,0 100%)" : "right:0;clip-path:polygon(0 0,100% 0,100% 100%)";
  const corner = side === "left" ? "border-bottom-left-radius:0" : "border-bottom-right-radius:0";
  const box = `box-sizing:border-box;border-radius:18px;${corner};background:#fff;color:#111b21;font-size:15px;pointer-events:auto;filter:drop-shadow(0 2px 8px rgba(0,0,0,.2))`;
  const point = `content:"";position:absolute;top:calc(100% - 1px);width:12px;height:12px;background:#fff;${tail}`;
  if (input.team)
    out.push(
      `.clk-team{position:relative;pointer-events:auto}.clk-team summary::-webkit-details-marker{display:none}`,
      `.clk-panel{${box};position:absolute;bottom:calc(100% + 16px);${side}:0;width:min(300px,calc(100vw - ${offset * 2}px));padding:16px}`,
      `.clk-panel::after{${point}}`,
      `.clk-panel strong{display:block;font-size:16px}.clk-panel p{margin:4px 0 0;white-space:pre-line}`,
      `.clk-panel ul{list-style:none;margin:12px 0 0;padding:0;max-height:50vh;overflow:auto}.clk-panel a{display:flex;align-items:center;gap:12px;min-height:48px;padding:6px 0;color:inherit;text-decoration:none;border-top:1px solid #dfe4e8}.clk-panel a:hover span b{text-decoration:underline}`,
      `.clk-panel i{flex:none;display:grid;place-items:center;width:36px;height:36px;border-radius:50%;background:${color};color:${on};font-size:14px;font-style:normal;font-weight:700}.clk-panel span{min-width:0}.clk-panel b,.clk-panel small{display:block}.clk-panel small{color:#54656f;font-size:13px}`,
    );
  else if (input.welcomeEnabled)
    out.push(
      `.clk-bubble{${box};position:relative;max-width:min(290px,100%);opacity:0;visibility:hidden;transform:translateY(6px);transition:opacity .2s,transform .2s,visibility 0s .2s}`,
      `.clk-bubble::after{${point}}`,
      `.clk-bubble.clk-show{opacity:1;visibility:visible;transform:none;transition:opacity .2s,transform .2s}`,
      `.clk-bubble a{display:block;padding:12px 16px;padding-inline-end:44px;border-radius:inherit;color:inherit;text-decoration:none;white-space:pre-line}`,
      `.clk-bubble strong{display:block;font-size:14px;color:${readableAs(color, "#ffffff")}}`,
      `.clk-close{position:absolute;top:4px;inset-inline-end:4px;width:36px;height:36px;padding:0;border:0;border-radius:50%;background:transparent;color:#54656f;font-size:20px;line-height:1;cursor:pointer}.clk-close:hover{background:#eef1f3}`,
    );
  out.push(`@media (prefers-reduced-motion:reduce){.clk-bubble{transition:none}}`, `@media print{.clk-wrap{display:none}}`);
  return out.join("\n");
}

/**
 * The script: shows the greeting, remembers that somebody closed it, and looks at the clock of the business.
 * Without it the button and the list of people still work, because both are plain links.
 */
function script(input: EmbedInput, at: Date | null): string {
  const welcome = !input.team && input.welcomeEnabled;
  const spans = input.hours && isZone(input.zone) ? spansOf(input.week) : [];
  // Without anything to show or to hide, closing time makes no difference.
  const clock = spans.length > 0 && (input.hideClosed || welcome || input.team);
  if (!welcome && !clock) return "";
  const lines = [`(function(){`, `  var w=document.getElementById("clk-wrap");if(!w)return;`];
  if (clock) {
    lines.push(
      `  var open=true,h=${inScript(spans)},p={},now=new Date(${at ? at.getTime() : ""}),lang=w.lang||undefined;`,
      `  try{`,
      `    new Intl.DateTimeFormat("en-US",{timeZone:${inScript(input.zone)},weekday:"short",hour:"2-digit",minute:"2-digit",hourCycle:"h23"}).formatToParts(now).forEach(function(x){p[x.type]=x.value});`,
      `    var m=["Mon","Tue","Wed","Thu","Fri","Sat","Sun"].indexOf(p.weekday)*1440+ +p.hour*60+ +p.minute;`,
      `    open=h.some(function(s){return m>=s[0]&&m<s[1]||m+10080<s[1]});`,
      `  }catch(e){}`,
      `  if(!open){`,
    );
    if (input.hideClosed) lines.push(`    w.hidden=true;return;`);
    else {
      lines.push(
        `    var n=(h.filter(function(s){return s[0]>m})[0]||h[0]||[0])[0],text=document.getElementById("clk-text");`,
        `    var day=new Intl.DateTimeFormat(lang,{weekday:"long",timeZone:"UTC"}).format(new Date(Date.UTC(2024,0,1+Math.floor(n/1440))));`,
        `    var time=new Intl.DateTimeFormat(lang,{hour:"numeric",minute:"2-digit",timeZone:"UTC"}).format(new Date(Date.UTC(2024,0,1,0,n)));`,
        `    if(text)text.textContent=${inScript(input.away.trim())}.replace("{day}",day).replace("{time}",time);`,
      );
    }
    lines.push(`  }`);
  }
  if (welcome) {
    const delay = Math.round(clamp(input.welcomeDelay, 0, 60) * 1000);
    lines.push(
      `  var b=document.getElementById("clk-bubble"),c=document.getElementById("clk-close"),k="clk-dismissed",seen=false;`,
      ...(input.rememberDismiss ? [`  try{seen=sessionStorage.getItem(k)==="1"}catch(e){}`] : []),
      `  if(!seen)setTimeout(function(){b.classList.add("clk-show")},${at ? Math.min(delay, 600) : delay});`,
      `  c.addEventListener("click",function(){b.classList.remove("clk-show");${input.rememberDismiss ? `try{sessionStorage.setItem(k,"1")}catch(e){}` : ""}});`,
    );
  }
  lines.push(`})();`);
  return lines.join("\n");
}

/** `at` is a moment to try out in the preview; the code for the website looks at the clock. */
export function makeEmbed(input: EmbedInput, at: Date | null = null): Embed {
  const name = input.label.trim() || t("Chat on WhatsApp");
  const withLabel = input.showLabel && input.label.trim().length > 0;
  const link = (digits: string, message: string) => escapeHtml(digits ? buildWaLink(digits, message) : "https://wa.me/");
  const face = `${chatIcon}${withLabel ? `\n    <span dir="auto">${escapeHtml(input.label.trim())}</span>` : ""}`;
  const greeting = `${input.agentName.trim() ? `<strong dir="auto">${escapeHtml(input.agentName.trim())}</strong>` : ""}`;
  const text = input.welcomeText.trim();
  let inner: string;
  if (input.team) {
    const rows = input.reachable.map(
      ({ name: who, role, digits, message }) =>
        `        <li><a href="${link(digits, message)}" target="_blank" rel="noopener"><i aria-hidden="true">${escapeHtml(initials(who))}</i><span dir="auto"><b>${escapeHtml(who.trim())}</b>${role.trim() ? `<small>${escapeHtml(role.trim())}</small>` : ""}</span></a></li>`,
    );
    inner = `  <details class="clk-team">
    <summary class="clk-btn" aria-label="${escapeHtml(name)}">
    ${face}
    </summary>
    <div class="clk-panel">
      ${greeting}
      <p dir="auto" id="clk-text">${escapeHtml(text)}</p>
      <ul>
${rows.join("\n")}
      </ul>
    </div>
  </details>`;
  } else {
    const bubble = input.welcomeEnabled
      ? `  <div class="clk-bubble" id="clk-bubble">
    <a href="${link(input.digits, input.message)}" target="_blank" rel="noopener">${greeting}<span dir="auto" id="clk-text">${escapeHtml(text)}</span></a>
    <button type="button" class="clk-close" id="clk-close" aria-label="${escapeHtml(t("Close message"))}">&times;</button>
  </div>
`
      : "";
    inner = `${bubble}  <a class="clk-btn" href="${link(input.digits, input.message)}" target="_blank" rel="noopener" aria-label="${escapeHtml(name)}">
    ${face}
  </a>`;
  }
  const html = `<div class="clk-wrap" id="clk-wrap" lang="${escapeHtml(locale())}" dir="${rtl() ? "rtl" : "ltr"}">
${inner}
</div>`;
  const css = styles(input, withLabel);
  const js = script(input, at);
  const full = `<!-- ${escapeHtml(t("WhatsApp chat button · generated with ChatLink (no tracking, no external requests)")).replace(/--+/g, "-")} -->
<style>
${css}
</style>
${html}${js ? `\n<script>\n${js}\n</script>` : ""}`;
  return { html, css, js, full, href: input.digits ? buildWaLink(input.digits, input.message) : "https://wa.me/" };
}

/** A made-up shop for the button to stand in, also as a file to try out. */
export function demoPage(embed: string, dark: boolean, name: string): string {
  const [ground, ink, soft, line] = dark ? ["#14201c", "#e6f0ea", "#22332d", "#3a5249"] : ["#ffffff", "#17251f", "#eef3f0", "#cfdad4"];
  const bar = (width: string) => `<div style="height:12px;width:${width};border-radius:6px;background:${line};margin:12px 0"></div>`;
  return `<!doctype html>
<html lang="${escapeHtml(locale())}" dir="${rtl() ? "rtl" : "ltr"}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${escapeHtml(t("Website button preview"))}</title>
<style>
html{scrollbar-width:thin;scrollbar-color:${line} transparent}
body{margin:0;min-height:100vh;background:${ground};color:${ink};font-family:system-ui,-apple-system,"Segoe UI",Roboto,Helvetica,Arial,sans-serif}
header{display:flex;justify-content:space-between;align-items:center;gap:16px;padding:18px 24px;border-bottom:1px solid ${line}}
header b{font-size:18px}header div{display:flex;gap:14px}header i{width:44px;height:10px;border-radius:5px;background:${line}}
main{padding:28px 24px}.shelf{display:grid;grid-template-columns:repeat(auto-fit,minmax(120px,1fr));gap:14px;margin-top:28px}.shelf div{height:120px;border-radius:10px;background:${soft}}
</style>
</head>
<body>
<header><b dir="auto">${escapeHtml(name)}</b><div aria-hidden="true"><i></i><i></i><i></i></div></header>
<main aria-hidden="true">${bar("72%")}${bar("88%")}${bar("54%")}<div class="shelf"><div></div><div></div><div></div></div></main>
${embed}
</body>
</html>
`;
}
