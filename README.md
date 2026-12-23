# ChatLink

**Live site: [chatlink.deadlymind.com](https://chatlink.deadlymind.com)**

Free WhatsApp link, QR code and website chat button generator for businesses.
Everything runs in the browser: no backend, no database, no accounts, no tracking, no paid APIs.

## Two designs

Two designs of this app live at the same address: the classic one, which visitors see first, and the new one. The button in the header changes between them, and a cookie remembers the choice. This branch holds the classic design; the new one is in the branch [`new-design`](https://github.com/Deadlymind/chatlink/tree/new-design). `.github/workflows/publish.yml` builds both and publishes them together, and `src/design/` explains how the change works.

## Features

| Page | What it does |
| --- | --- |
| `/` | Link generator: country picker with flags and dialing codes, number validation (libphonenumber-js), prefilled message, templates, live chat mockup, QR tab, copy/open/save, recent links, FAQ landing page |
| `/qr-code` | QR generator from a number, a pasted wa.me link or a saved link. Colors, rounded dots, error correction, quiet zone, PNG (256–2048 px) and SVG download, copy SVG code |
| `/bulk` | Bulk links from CSV (upload, drag-and-drop or paste), auto column detection, default country, per-row `{column}` placeholders, validation summary, per-row QR PNG, CSV export, save to My links |
| `/website-button` | Floating chat button builder: color, position, size, offset, text label, welcome bubble (title, text, delay, dismiss memory), live sandboxed preview (desktop/mobile, light/dark site), copy full snippet or HTML/CSS/JS separately |
| `/contact-card` | One-file HTML contact card with chat button, inline SVG QR, email/website/address, accent color, light/dark |
| `/templates` | Customer service, e-commerce, order confirmation, appointment and sales templates with placeholders |
| `/links` | Saved links (localStorage): search, edit, duplicate, delete with undo, QR PNG, CSV export, clear all |

Light/dark mode follows the system and can be toggled in the header.

### What ChatLink deliberately does not do

- It does not send messages, automate chats or use the WhatsApp API. Links only open a chat with a prefilled message; a person still taps send.
- It does not check whether a number has a WhatsApp account. "Valid" means the number matches its country's numbering plan.
- It does not shorten links or proxy them through a server. QR codes contain the `wa.me` link itself, so they never expire.

## Link format

```
https://wa.me/<digits>?text=<encodeURIComponent(message)>
```

- The number is parsed with `libphonenumber-js/max` and output as E.164 digits without `+` (for example `14155552671`). Input may include spaces, brackets, dashes, a national trunk `0`, or an international `+`/`00` prefix.
- The message is normalised (CRLF → LF, trailing whitespace trimmed) and encoded with `encodeURIComponent`, so emoji, accents, line breaks and `& # ? "` survive.
- See [`src/lib/whatsapp.ts`](src/lib/whatsapp.ts) and [`src/lib/phone.ts`](src/lib/phone.ts).

## Privacy and storage

All data stays in the browser's `localStorage`:

| Key | Contents |
| --- | --- |
| `chatlink:links:v1` | Saved links (max 500) |
| `chatlink:country` | Last selected country |
| `chatlink:button:v1` | Website button settings |
| `chatlink:card:v1` | Contact card settings |
| `theme` | Light/dark preference (next-themes) |

CSV files are read with `File.text()` and parsed locally. Generated embed code loads nothing external. CSV exports neutralise spreadsheet formula injection (cells starting with `= + - @`).

## Tech stack

Next.js 16 (App Router, Turbopack) · TypeScript · Tailwind CSS 4 · shadcn/ui (Base UI) · Lucide · libphonenumber-js · qrcode · papaparse · next-themes · sonner.

Flag SVGs in `public/flags` come from [country-flag-icons](https://gitlab.com/catamphetamine/country-flag-icons) (MIT) and are served locally.

## Development

Requires Node.js 20.9+ (tested with Node 22).

```bash
npm install
npm run dev          # http://localhost:3000
```

Quality checks:

```bash
npm run lint         # ESLint (next/core-web-vitals + TypeScript)
npm run typecheck    # tsc --noEmit
npm run build        # production build
npm run check        # all three
```

## Configuration

Copy `.env.example` to `.env.local` and set your public URL. It's used for canonical URLs, Open Graph tags, `sitemap.xml` and `robots.txt`:

```
NEXT_PUBLIC_SITE_URL=https://your-domain.com
```

It's read at build time, so set it in your host's environment before building.

## Deployment

Every route is prerendered as static content, so you can deploy either as a Node app or as plain static files.

### Vercel (simplest)

1. Push the repo to GitHub/GitLab/Bitbucket and import it in Vercel.
2. Framework preset: Next.js (auto-detected). No build settings to change.
3. Add `NEXT_PUBLIC_SITE_URL` under Project → Settings → Environment Variables.
4. Deploy.

### Any static host (Netlify, Cloudflare Pages, GitHub Pages, S3, nginx)

```bash
npm run build:static   # writes plain HTML/CSS/JS to ./out
```

On Windows PowerShell, use `$env:STATIC_EXPORT="1"; npm run build` (the npm script uses POSIX env syntax).

`scripts/fix-export.mjs` runs after every `npm run build` (npm `postbuild`). Next.js 16 writes the per-segment link-prefetch files into nested folders when the build runs on Windows, which makes in-site link clicks request files that are not there. The script renames them to the file names the browser asks for. It does nothing on macOS and Linux, where the export is already correct.

Then upload `out/`:

- **Netlify**: build command `npm run build:static`, publish directory `out`.
- **Cloudflare Pages**: build command `npm run build:static`, output directory `out`.
- **GitHub Pages**: publish `out/` with an Actions workflow. If the site lives under a sub-path (`user.github.io/chatlink`), add `basePath: "/chatlink"` to `next.config.ts`.
- **nginx / Apache / S3**: serve `out/` as the web root. Pages are emitted as `bulk.html` etc.; for clean URLs use `try_files $uri $uri.html $uri/ =404;` (nginx) or enable "index/extension" rewrites on your host.

### Node server (VPS, Docker, Render, Railway)

```bash
npm ci
npm run build
npm start            # serves on port 3000 (set PORT to change)
```

## Project structure

```
src/
  app/                  routes, metadata, sitemap, robots, manifest
  components/
    tool/               generator, QR, bulk, button, card, templates, saved links
    ui/                 shadcn/ui components
  lib/
    phone.ts            parsing & validation (libphonenumber-js)
    whatsapp.ts         wa.me link building/parsing
    qr.ts               QR matrix → SVG/PNG
    embed.ts            website button code generator
    card.ts             HTML contact card generator
    csv.ts              CSV parse/export
    links.ts, storage.ts, preferences.ts   localStorage stores
    templates.ts        message templates
public/flags/           local country flag SVGs
```

## Disclaimer

ChatLink is independent and not affiliated with, endorsed by or sponsored by WhatsApp or Meta Platforms, Inc. WhatsApp is a trademark of its owner.
