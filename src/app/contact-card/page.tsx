import type { Metadata } from "next";
import { CardTool } from "@/tools/card";

export const metadata: Metadata = {
  title: "HTML Contact Card with WhatsApp Button",
  description: "Create a simple digital business card as a single HTML file, with a WhatsApp chat button, QR code, email and website. Free and private.",
  alternates: { canonical: "/contact-card/" },
};

export default function Page() {
  return (
    <main id="main">
      <CardTool />
    </main>
  );
}
