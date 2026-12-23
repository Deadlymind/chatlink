import type { Metadata } from "next";
import { topics } from "@/lib/faq";
import { Questions } from "@/parts/questions";
import { QuestionsData } from "@/parts/questions-data";
import { QrTool } from "@/tools/qr";

export const metadata: Metadata = {
  title: "WhatsApp QR Code Generator — PNG & SVG",
  description: "Create a free WhatsApp QR code with a prefilled message. Customise colors, download high-resolution PNG or vector SVG for print. No sign-up, no expiry.",
  alternates: { canonical: "/qr-code/" },
};

const { items } = topics.find(({ id }) => id === "codes") as (typeof topics)[number];

export default function QrPage() {
  return (
    <main id="main">
      <QuestionsData items={items} />
      <QrTool />
      <section className="asked" aria-labelledby="asked">
        <h2 id="asked">Before you print it</h2>
        <Questions items={items} />
      </section>
    </main>
  );
}
