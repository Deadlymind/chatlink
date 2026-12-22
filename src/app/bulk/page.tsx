import type { Metadata } from "next";
import { FileSpreadsheet } from "lucide-react";
import { FaqList, JsonLd, PageHeader } from "@/components/page-header";
import { BulkTool } from "@/components/tool/bulk-tool";
import { faqJsonLd } from "@/lib/faq";

export const metadata: Metadata = {
  title: "Bulk WhatsApp Link Generator from CSV",
  description:
    "Generate many wa.me click-to-chat links at once from a CSV file. Per-row messages with placeholders, number validation, QR codes and CSV export. Processed locally in your browser.",
  alternates: { canonical: "/bulk" },
};

const FAQ = [
  {
    q: "What should my CSV look like?",
    a: "Start with a header row, then add one contact per row. Only the phone column is required. You can also include a name, a two-letter country code (such as US, GB or IN) and a message. Download the template to get started.",
  },
  {
    q: "Is my file uploaded?",
    a: "No. The CSV is read and processed in your browser. Nothing is sent to a server.",
  },
  {
    q: "Can I personalise messages?",
    a: "Yes. Write a default message using any column as a placeholder, e.g. “Hi {name}, your order {order} is ready”. Rows with their own message column keep it.",
  },
  {
    q: "Can I use this to message many people at once?",
    a: "No — and that's intentional. ChatLink only creates links. Each chat still has to be opened and sent by a person, which keeps you within WhatsApp's rules against unsolicited bulk messaging.",
  },
];

export default function BulkPage() {
  return (
    <>
      <JsonLd data={faqJsonLd(FAQ)} />
      <PageHeader
        icon={FileSpreadsheet}
        eyebrow="Bulk links"
        title="Bulk WhatsApp links from a CSV"
        description="Turn a list of numbers into click-to-chat links, with personalised messages and validation. Export the result back to CSV."
      />
      <div className="mx-auto max-w-6xl px-4 py-10">
        <BulkTool />
      </div>
      <section className="mx-auto max-w-6xl px-4 pb-16">
        <h2 className="mb-6 text-xl font-semibold">Bulk generation FAQ</h2>
        <FaqList items={FAQ} />
      </section>
    </>
  );
}
