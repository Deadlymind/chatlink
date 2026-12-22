import type { Metadata } from "next";
import "../text.css";

export const metadata: Metadata = {
  title: "Bulk WhatsApp Link Generator from CSV",
  description: "Generate many wa.me click-to-chat links at once from a CSV file. Per-row messages with placeholders, number validation, QR codes and CSV export. Processed locally in your browser.",
  alternates: { canonical: "/bulk/" },
};

export default function Page() {
  return (
    <main id="main" className="text">
      <div className="text-head">
        <h1>Many links at once</h1>
      </div>
    </main>
  );
}
