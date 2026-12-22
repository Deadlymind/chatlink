import Link from "next/link";
import {
  ArrowRight,
  Code2,
  FileSpreadsheet,
  FileText,
  IdCard,
  Lock,
  MessageSquareText,
  QrCode,
  ShieldCheck,
  Smartphone,
  Zap,
} from "lucide-react";
import { LinkGenerator } from "@/components/tool/link-generator";
import { JsonLd } from "@/components/page-header";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { HOME_FAQ, faqJsonLd } from "@/lib/faq";
import { SITE } from "@/lib/site";

const TOOLS = [
  {
    href: "/qr-code",
    icon: QrCode,
    title: "QR code generator",
    text: "Print-ready QR codes for counters, flyers and packaging. PNG up to 2048px or crisp SVG.",
  },
  {
    href: "/bulk",
    icon: FileSpreadsheet,
    title: "Bulk links from CSV",
    text: "Turn a spreadsheet of contacts into links in seconds, with per-row messages. Export back to CSV.",
  },
  {
    href: "/website-button",
    icon: Code2,
    title: "Website chat button",
    text: "A floating chat button with a welcome bubble. Pick colors, position and size — copy the code.",
  },
  {
    href: "/contact-card",
    icon: IdCard,
    title: "HTML contact card",
    text: "A one-file digital business card with a chat button and QR code you can host anywhere.",
  },
  {
    href: "/templates",
    icon: FileText,
    title: "Message templates",
    text: "Ready-made messages for support, orders, appointments, e-commerce and sales inquiries.",
  },
];

const STEPS = [
  { title: "Enter your number", text: "Choose the country and type the number the way you normally would." },
  { title: "Add a message", text: "Optional. Start from a template — the customer can edit before sending." },
  { title: "Share it anywhere", text: "Copy the link, download the QR code or add a chat button to your site." },
];

const BENEFITS = [
  { icon: Lock, title: "Private by design", text: "No server, no database, no tracking. Your data never leaves your browser." },
  { icon: ShieldCheck, title: "Correctly encoded", text: "Phone numbers use international format, and messages are safely encoded for the link." },
  { icon: Zap, title: "Instant & free", text: "No account required. Download QR codes without watermarks." },
  { icon: Smartphone, title: "Mobile-first", text: "Built to be used on a phone, right where you chat with customers." },
];

export default function HomePage() {
  const appLd = {
    "@context": "https://schema.org",
    "@type": "WebApplication",
    name: SITE.name,
    url: SITE.url,
    description: SITE.description,
    applicationCategory: "BusinessApplication",
    operatingSystem: "Any",
    offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
  };

  return (
    <>
      <JsonLd data={appLd} />
      <JsonLd data={faqJsonLd(HOME_FAQ)} />

      <section className="hero-glow">
        <div className="mx-auto max-w-6xl px-4 pb-6 pt-10 md:pt-16">
          <p className="mb-4 inline-flex items-center gap-2 rounded-full border bg-background/70 px-3 py-1 text-xs font-medium text-muted-foreground">
            <span className="size-1.5 rounded-full bg-primary" aria-hidden="true" />
            Free · No sign-up · Nothing leaves your browser
          </p>
          <h1 className="max-w-3xl text-4xl font-semibold tracking-tight text-balance md:text-5xl">
            WhatsApp links, QR codes and chat buttons for your business
          </h1>
          <p className="mt-4 max-w-2xl text-lg text-pretty text-muted-foreground">
            Let customers message you in one tap. Create a wa.me link with a prefilled message, download a QR code,
            and add a chat button to your website — in under a minute.
          </p>
        </div>
      </section>

      <section id="generator" className="mx-auto max-w-6xl scroll-mt-20 px-4 pb-16 pt-4" aria-label="WhatsApp link generator">
        <LinkGenerator />
      </section>

      <section id="how-it-works" className="scroll-mt-20 border-y bg-muted/40">
        <div className="mx-auto max-w-6xl px-4 py-16">
          <h2 className="text-2xl font-semibold tracking-tight md:text-3xl">How it works</h2>
          <ol className="mt-8 grid gap-6 md:grid-cols-3">
            {STEPS.map((s, i) => (
              <li key={s.title} className="relative rounded-2xl border bg-card p-6">
                <span className="mb-4 grid size-9 place-items-center rounded-full bg-primary text-sm font-semibold text-primary-foreground">
                  {i + 1}
                </span>
                <h3 className="font-medium">{s.title}</h3>
                <p className="mt-1.5 text-sm text-muted-foreground">{s.text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-16">
        <div className="flex flex-col gap-2 md:flex-row md:items-end md:justify-between">
          <div>
            <h2 className="text-2xl font-semibold tracking-tight md:text-3xl">More tools for click-to-chat</h2>
            <p className="mt-2 max-w-xl text-muted-foreground">Each tool runs entirely in your browser.</p>
          </div>
        </div>
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {TOOLS.map((t) => (
            <Link
              key={t.href}
              href={t.href}
              className="group rounded-2xl border bg-card p-6 transition hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md focus-visible:ring-3 focus-visible:ring-ring/50 outline-none"
            >
              <span className="grid size-10 place-items-center rounded-xl bg-accent text-accent-foreground">
                <t.icon className="size-5" aria-hidden="true" />
              </span>
              <h3 className="mt-4 flex items-center gap-1 font-medium">
                {t.title}
                <ArrowRight className="size-4 opacity-0 transition group-hover:translate-x-0.5 group-hover:opacity-100" />
              </h3>
              <p className="mt-1.5 text-sm text-muted-foreground">{t.text}</p>
            </Link>
          ))}
          <div className="rounded-2xl border border-dashed p-6">
            <span className="grid size-10 place-items-center rounded-xl bg-muted text-muted-foreground">
              <MessageSquareText className="size-5" aria-hidden="true" />
            </span>
            <h3 className="mt-4 font-medium">No spam, ever</h3>
            <p className="mt-1.5 text-sm text-muted-foreground">
              ChatLink only creates links that people choose to tap. It doesn&apos;t send, schedule or broadcast messages.
            </p>
          </div>
        </div>
      </section>

      <section className="border-y bg-muted/40">
        <div className="mx-auto grid max-w-6xl gap-6 px-4 py-14 sm:grid-cols-2 lg:grid-cols-4">
          {BENEFITS.map((b) => (
            <div key={b.title}>
              <b.icon className="size-5 text-primary" aria-hidden="true" />
              <h3 className="mt-3 font-medium">{b.title}</h3>
              <p className="mt-1 text-sm text-muted-foreground">{b.text}</p>
            </div>
          ))}
        </div>
      </section>

      <section id="faq" className="mx-auto max-w-3xl scroll-mt-20 px-4 py-16">
        <h2 className="text-2xl font-semibold tracking-tight md:text-3xl">Frequently asked questions</h2>
        <Accordion className="mt-6">
          {HOME_FAQ.map((f) => (
            <AccordionItem key={f.q} value={f.q}>
              <AccordionTrigger className="text-start text-base">{f.q}</AccordionTrigger>
              <AccordionContent className="text-muted-foreground">{f.a}</AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      </section>
    </>
  );
}
