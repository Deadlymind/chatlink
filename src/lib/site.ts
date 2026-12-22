export const site = {
  name: "ChatLink",
  title: "ChatLink: a chat that opens with the words already there",
  description: "Make WhatsApp links with the number and the first words filled in, as a link, a QR code, a door sticker or a button for your website. Free, no sign-up, and everything stays in your browser.",
  address: (process.env.NEXT_PUBLIC_SITE_URL || "https://chatlink.deadlymind.com").replace(/\/$/, ""),
  source: "https://github.com/Deadlymind/chatlink",
  loadout: "https://deadlymind.com/en/loadout",
} as const;

export type Page = { href: string; title: string };
/** The tools, in the order of the header. */
export const tools: readonly Page[] = [
  { href: "/", title: "Link" },
  { href: "/qr-code/", title: "QR code" },
  { href: "/print/", title: "Print" },
  { href: "/website-button/", title: "Website button" },
  { href: "/contact-card/", title: "Contact card" },
  { href: "/bulk/", title: "Bulk" },
  { href: "/templates/", title: "Templates" },
  { href: "/read/", title: "Read a link" },
  { href: "/links/", title: "My links" },
];
export const pages: readonly Page[] = [...tools, { href: "/faq/", title: "Frequently asked questions" }, { href: "/privacy/", title: "Privacy" }];
