export type Faq = { q: string; a: string };

export const homeFaq: readonly Faq[] = [
  {
    q: "What is a WhatsApp click-to-chat link?",
    a: "It's a link in the format https://wa.me/<number> that opens a WhatsApp chat with that number, without the customer having to save it as a contact first. You can add ?text= to prefill a message.",
  },
  {
    q: "Is ChatLink free? Do I need an account?",
    a: "Yes, it's completely free and there's no sign-up. ChatLink is a static web app: links, QR codes and embed code are generated in your browser.",
  },
  {
    q: "Does this send messages automatically?",
    a: "No. A link only opens a chat with your message prefilled; the person still has to tap send. ChatLink doesn't use the WhatsApp API and can't send, schedule or broadcast messages.",
  },
  {
    q: "Does ChatLink check if a number has WhatsApp?",
    a: "No. ChatLink checks that the number is correctly formatted for its country using international numbering rules. It can't know whether that number is registered on WhatsApp — test the link yourself before sharing it.",
  },
];

export type Topic = { id: string; title: string; items: readonly Faq[] };
export const topics: readonly Topic[] = [
  {
    id: "links",
    title: "Links and numbers",
    items: [
      ...homeFaq,
      {
        q: "How should I format the phone number?",
        a: "Pick the country and type the number as you normally would: spaces, brackets and a leading zero are fine. ChatLink turns it into the digits a link needs, for example 12025550143. You can also paste a full number that starts with + or 00.",
      },
      {
        q: "Can I use emoji, line breaks and other languages in the message?",
        a: "Yes. Every sign is written in code inside the link, so emoji, accents, other scripts, line breaks and signs like & # ? arrive as you typed them. Bold, italics and lists work too: they are the signs WhatsApp itself uses.",
      },
      {
        q: "Is ChatLink affiliated with WhatsApp?",
        a: "No. ChatLink is an independent tool that builds links in WhatsApp's public wa.me format. WhatsApp is a trademark of its owner.",
      },
    ],
  },
  {
    id: "codes",
    title: "QR codes and print",
    items: [
      {
        q: "Do the QR codes expire?",
        a: "No. The QR code contains the wa.me link itself, not a redirect through our servers, so it keeps working as long as the number does. Download it as PNG for social media or SVG for print.",
      },
      {
        q: "PNG or SVG — which should I download?",
        a: "Use PNG for social media, websites and messaging. Use SVG for print (flyers, stickers, packaging) because it scales to any size without blurring.",
      },
      {
        q: "How big should I print it?",
        a: "At least 2 × 2 cm (0.8 in) for close-range scanning, and larger for posters viewed from a distance. Keep the white border (quiet zone) around the code.",
      },
      {
        q: "Why does a long message make the code harder to scan?",
        a: "Every character is stored in the code, so long messages create denser patterns. Keep messages short for small prints.",
      },
      {
        q: "Which paper do the pieces for print fit?",
        a: "A4 and US Letter. A table tent takes one sheet and stands by itself once it is folded and glued. Stickers and cards come one by one with 3 mm of extra colour for a print shop, or as many as fit on a sheet for your own printer.",
      },
    ],
  },
  {
    id: "button",
    title: "The button for your website",
    items: [
      {
        q: "Does it work with WordPress, Shopify, Wix or Squarespace?",
        a: "Yes. Any platform that lets you add custom HTML to the page footer can use the snippet.",
      },
      {
        q: "Does the button load anything from ChatLink?",
        a: "No. The snippet is self-contained: inline CSS, an inline SVG icon and a few lines of optional JavaScript. It works even if ChatLink goes offline.",
      },
      {
        q: "Is the button accessible?",
        a: "It's a real link with an accessible name, a visible focus ring and respects reduced-motion settings. The welcome bubble can be closed with a button.",
      },
      {
        q: "How does the button know that we are open?",
        a: "The code carries your opening hours and your time zone. The browser of the visitor looks at its clock and works out what time it is at your place. Nothing is asked from a server.",
      },
      {
        q: "Can I change it later?",
        a: "Your settings are remembered in this browser. Adjust them here and replace the snippet on your site.",
      },
    ],
  },
  {
    id: "lists",
    title: "Whole lists",
    items: [
      {
        q: "What should my list look like?",
        a: "One row for each person, with a heading above every column. Only the numbers are needed. Columns for the name, a two-letter country code, the words and a folder are recognised by themselves. CSV, Excel and OpenDocument files all work.",
      },
      {
        q: "Is my file uploaded?",
        a: "No. The file is opened by your own browser and goes nowhere.",
      },
      {
        q: "Can I personalise messages?",
        a: "Yes. Write a default message using any column as a placeholder, e.g. “Hi {name}, your order {order} is ready”. Rows with their own message column keep it.",
      },
      {
        q: "Can I use this to message many people at once?",
        a: "No — and that's intentional. ChatLink only creates links. Each chat still has to be opened and sent by a person, which keeps you within WhatsApp's rules against unsolicited bulk messaging.",
      },
    ],
  },
  {
    id: "storage",
    title: "What is kept, and where",
    items: [
      {
        q: "Where is my data stored?",
        a: "Only in your browser's local storage on this device. ChatLink has no backend or database, and doesn't send your numbers or messages anywhere. Clearing your browser data removes saved links, so export a CSV if you want a backup.",
      },
      {
        q: "How do I move my links to another device?",
        a: "Export them as a CSV on the page My links and open that file on the same page of the other device. Names, folders, numbers and words come along.",
      },
      {
        q: "Does it work without the internet?",
        a: "Once you have opened it, yes. The page, the codes and the files for print are all made on your device. Only the chat itself needs a connection.",
      },
    ],
  },
];

export const faqJsonLd = (items: readonly Faq[]) => ({
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: items.map(({ q, a }) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })),
});
