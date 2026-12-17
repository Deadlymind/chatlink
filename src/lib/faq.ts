export type Faq = { q: string; a: string };

export const HOME_FAQ: Faq[] = [
  {
    q: "What is a WhatsApp click-to-chat link?",
    a: "It's a link in the format https://wa.me/<number> that opens a WhatsApp chat with that number, without the customer having to save it as a contact first. You can add ?text= to prefill a message.",
  },
  {
    q: "Is ChatLink free? Do I need an account?",
    a: "Yes, it's completely free and there's no sign-up. ChatLink is a static web app: links, QR codes and embed code are generated in your browser.",
  },
  {
    q: "Where is my data stored?",
    a: "Only in your browser's local storage on this device. ChatLink has no backend or database, and doesn't send your numbers or messages anywhere. Clearing your browser data removes saved links, so export a CSV if you want a backup.",
  },
  {
    q: "Does ChatLink check if a number has WhatsApp?",
    a: "No. ChatLink checks that the number is correctly formatted for its country using international numbering rules. It can't know whether that number is registered on WhatsApp — test the link yourself before sharing it.",
  },
  {
    q: "How should I format the phone number?",
    a: "Pick the country and type the number as you normally would — spaces, brackets and leading zeros are fine. ChatLink converts it to the international digits-only format wa.me needs (for example 14155552671). You can also paste a full number starting with + or 00.",
  },
  {
    q: "Can I use emoji, line breaks and other languages in the message?",
    a: "Yes. Messages are URL-encoded with encodeURIComponent, so emoji, accents, non-Latin scripts, line breaks and characters like & # ? are preserved.",
  },
  {
    q: "Does this send messages automatically?",
    a: "No. A link only opens a chat with your message prefilled; the person still has to tap send. ChatLink doesn't use the WhatsApp API and can't send, schedule or broadcast messages.",
  },
  {
    q: "Do the QR codes expire?",
    a: "No. The QR code contains the wa.me link itself, not a redirect through our servers, so it keeps working as long as the number does. Download it as PNG for social media or SVG for print.",
  },
  {
    q: "Will the website chat button slow down my site?",
    a: "The embed is a few kilobytes of plain HTML, CSS and optional vanilla JavaScript. It loads no external scripts, fonts, cookies or trackers.",
  },
  {
    q: "Is ChatLink affiliated with WhatsApp?",
    a: "No. ChatLink is an independent tool that builds links in WhatsApp's public wa.me format. WhatsApp is a trademark of its owner.",
  },
];

export function faqJsonLd(items: Faq[]) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: items.map((f) => ({
      "@type": "Question",
      name: f.q,
      acceptedAnswer: { "@type": "Answer", text: f.a },
    })),
  };
}
