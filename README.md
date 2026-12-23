![ChatLink's start page: the words "Say it for them", a yellow speech bubble with a customer's first words in it, the link that grows out of them, and a QR code whose squares have the colours of the link's three parts](.github/screenshot.jpg)

# ChatLink

Write the first words for your customers. ChatLink turns a phone number and a message into a WhatsApp link that opens the chat with the words already typed, and puts it on a door, a table, an invoice or a website.

[Open ChatLink](https://chatlink.deadlymind.com/?look=new) or look at [the other free tools](https://deadlymind.com/loadout).

## What it does

- **A link you can read.** Address, number and words each have a colour, in the link and in the squares of its QR code. Touch a part and it lights up in both.
- **Numbers the way people write them.** `+49 (0)30 123456`, `0171 1234567` with Germany chosen, `0049…`, `٠١٧١ ١٢٣٤٥٦٧`: they all become the digits a link needs. Two numbers in one field, letters between digits or a number that a spreadsheet has shortened are refused with a reason, because the digits left over would belong to somebody else.
- **The message as WhatsApp shows it.** Bold, italic, lists and quotes look right while you write them, and a phone next to it shows how they arrive. 25 opening lines with gaps to fill.
- **Read a link.** Paste one from a website, a flyer or a mail, or a picture of its QR code. The page says what is wrong with it, one point at a time, and gives you a version that works.
- **Things to print.** A door sticker in the shape of a speech bubble, a table tent that folds and stands, a notice, a card, and a strip for the foot of an invoice, at the size of real paper, as PDF, SVG or PNG. One piece or a whole sheet with cutting lines, with extra colour for the print shop.
- **A button for your website.** A few lines of HTML that load nothing. It can greet visitors, let them choose between several people, and know your opening hours in your own time zone: outside of them it says when you are back.
- **A contact card.** One HTML file for any web space, and an entry for the address book.
- **Many links at once.** Paste rows from a spreadsheet or open a CSV, Excel or OpenDocument file with up to 5000 people. Rows with a fault come first and can be repaired in place. Out come a list with every link and an archive with every code.
- **My links.** Folders, search, export and import, kept in this browser only.

The interface speaks 20 languages, also from right to left.

ChatLink sends no messages and does not use the WhatsApp API. A link opens a chat, and a person taps send. "Valid" means that a number fits the plan of its country, not that it has WhatsApp.

## How it is built

A static Next.js site without a server. The parts that matter have no framework in them:

| Folder | What is in it |
| --- | --- |
| `src/lib` | Numbers (`phone.ts`, on top of libphonenumber), words and links (`whatsapp.ts`, `format.ts`), the reader of broken links (`inspect.ts`), tables and rows (`csv.ts`, `rows.ts`), opening hours and the code for websites (`hours.ts`, `embed.ts`), the card (`card.ts`) and saved links (`links.ts`) |
| `src/qr` | The encoder after ISO/IEC 18004, which remembers for every square which letter it carries, and the drawing of it |
| `src/print` | Pieces of paper in millimetres, words fitted to their place and traced to outlines, and a small PDF writer |
| `src/files` | ZIP, and a reader for Excel and OpenDocument files |
| `src/link` | The work of the visitor: one document for undo, draft and all tools |
| `src/tools`, `src/bulk`, `src/read`, `src/home` | The pages |
| `src/kit` | Undo, drafts, shortcuts and file handling shared with the other tools |

Libraries that weigh something (the phone numbers of the whole world, the QR decoder) are only loaded when somebody needs them.

Two designs of this app live at the same address: the classic one, which visitors see first, and this new one. The button in the header changes between them, and a cookie remembers the choice. The branch `new-design` holds the finished state of this design. Links, button and card saved in the classic one arrive here by themselves, and what is stored there stays as it is.

## Working on it

Use Node.js 26 and npm 11 or newer.

```sh
npm ci
npm run dev        # http://localhost:3000
npm run lint
npm run typecheck
npm test           # numbers of every country, as written there and dialled from abroad, codes through another decoder, files, opening hours
STATIC_EXPORT=1 npm run build      # writes the site to out/
npm run e2e        # the built site in a browser
```

Set `NEXT_PUBLIC_SITE_URL` to the address the site will have: it is used for link previews and the site map. The workflow on `main` builds both designs and publishes them together.

## Privacy

Everything happens in the browser. Numbers, messages, lists and pictures are not sent anywhere, and there is no analytics. The only cookie remembers which design you have chosen. The link you are working on, your list and your saved links are kept in the browser's storage and can be cleared on the privacy page. The code for a website, the card and the QR codes hold the `wa.me` link itself: nothing in them leads to this site, so they keep working without it.

Flags come from [country-flag-icons](https://gitlab.com/catamphetamine/country-flag-icons) (MIT).
