import type { Metadata } from "next";
import { IdCard } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { CardTool } from "@/components/tool/card-tool";

export const metadata: Metadata = {
  title: "HTML Contact Card with WhatsApp Button",
  description:
    "Create a simple digital business card as a single HTML file, with a WhatsApp chat button, QR code, email and website. Free and private.",
  alternates: { canonical: "/contact-card" },
};

export default function ContactCardPage() {
  return (
    <>
      <PageHeader
        icon={IdCard}
        eyebrow="Contact card"
        title="Simple HTML contact card"
        description="A lightweight digital business card with a chat button and QR code. Download one HTML file and host it anywhere — GitHub Pages, Netlify, your own site."
      />
      <div className="mx-auto max-w-6xl px-4 py-10 pb-16">
        <CardTool />
      </div>
    </>
  );
}
