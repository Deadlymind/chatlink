import type { Metadata } from "next";
import { FileText } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { TemplatesBrowser } from "@/components/tool/templates-browser";

export const metadata: Metadata = {
  title: "WhatsApp Message Templates for Businesses",
  description:
    "Free prefilled message templates for WhatsApp links: customer service, e-commerce inquiries, order confirmations, appointment booking and sales.",
  alternates: { canonical: "/templates" },
};

export default function TemplatesPage() {
  return (
    <>
      <PageHeader
        icon={FileText}
        eyebrow="Templates"
        title="Message templates for click-to-chat links"
        description="Start from a ready-made message for support, orders, bookings and sales. Highlighted parts are placeholders you fill in."
      />
      <div className="mx-auto max-w-6xl px-4 py-10 pb-16">
        <TemplatesBrowser />
      </div>
    </>
  );
}
