import type { Metadata } from "next";
import { QrCode } from "lucide-react";
import { FaqList, JsonLd, PageHeader } from "@/components/page-header";
import { QrTool } from "@/components/tool/qr-tool";
import { faqJsonLd } from "@/lib/faq";

export const metadata: Metadata = {
  title: "WhatsApp QR Code Generator — PNG & SVG",
  description:
    "Create a free WhatsApp QR code with a prefilled message. Customise colors, download high-resolution PNG or vector SVG for print. No sign-up, no expiry.",
  alternates: { canonical: "/qr-code" },
};

const FAQ = [
  {
    q: "PNG or SVG — which should I download?",
    a: "Use PNG for social media, websites and messaging. Use SVG for print (flyers, stickers, packaging) because it scales to any size without blurring.",
  },
  {
    q: "How big should I print it?",
    a: "At least 2 × 2 cm (0.8 in) for close-range scanning, and larger for posters viewed from a distance. Keep the white border (quiet zone) around the code.",
  },
  {
    q: "Will the QR code stop working?",
    a: "No. The code contains the wa.me link directly — there's no redirect or account behind it that could expire.",
  },
  {
    q: "Why does a long message make the code harder to scan?",
    a: "Every character is stored in the code, so long messages create denser patterns. Keep messages short for small prints.",
  },
];

export default function QrPage() {
  return (
    <>
      <JsonLd data={faqJsonLd(FAQ)} />
      <PageHeader
        icon={QrCode}
        eyebrow="QR code generator"
        title="WhatsApp QR code generator"
        description="Customers scan, the chat opens with your message ready. Download as PNG or SVG — free, no watermark, never expires."
      />
      <div className="mx-auto max-w-6xl px-4 py-10">
        <QrTool />
      </div>
      <section className="mx-auto max-w-6xl px-4 pb-16">
        <h2 className="mb-6 text-xl font-semibold">QR code tips</h2>
        <FaqList items={FAQ} />
      </section>
    </>
  );
}
