export const SITE = {
  name: "ChatLink",
  tagline: "Free WhatsApp link, QR code & website chat button generator",
  description:
    "Create wa.me click-to-chat links with a prefilled message, download QR codes as PNG or SVG, bulk-generate links from CSV and add a WhatsApp chat button to your website. Free, no sign-up, everything stays in your browser.",
  url: (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/$/, ""),
};

export const TOOLS = [
  { href: "/", label: "Link generator", short: "Generator" },
  { href: "/qr-code", label: "QR code generator", short: "QR code" },
  { href: "/bulk", label: "Bulk links from CSV", short: "Bulk" },
  { href: "/website-button", label: "Website chat button", short: "Website button" },
  { href: "/contact-card", label: "Contact card", short: "Contact card" },
  { href: "/templates", label: "Message templates", short: "Templates" },
  { href: "/links", label: "My saved links", short: "My links" },
] as const;
