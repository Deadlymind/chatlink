import type { Metadata } from "next";
import { LinesTool } from "@/tools/lines";

export const metadata: Metadata = {
  title: "WhatsApp Message Templates for Businesses",
  description: "Free prefilled message templates for WhatsApp links: customer service, e-commerce inquiries, order confirmations, appointment booking and sales.",
  alternates: { canonical: "/templates/" },
};

export default function TemplatesPage() {
  return (
    <main id="main">
      <LinesTool />
    </main>
  );
}
