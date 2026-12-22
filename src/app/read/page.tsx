import type { Metadata } from "next";
import { readLink } from "@/lib/inspect";
import { analyzePhone } from "@/lib/phone";
import { brokenLink } from "@/read/sample";
import { ReadTool } from "@/read/tool";

export const metadata: Metadata = {
  title: "Check and repair a WhatsApp link",
  description: "Paste any wa.me or api.whatsapp.com link and see its number, its words and its faults, with a clean version to copy. It also reads QR codes from photos, all in your browser.",
  alternates: { canonical: "/read/" },
};

export default function ReadPage() {
  return (
    <main id="main">
      <ReadTool sample={{ text: brokenLink, reading: readLink(brokenLink, "US", analyzePhone) }} />
    </main>
  );
}
