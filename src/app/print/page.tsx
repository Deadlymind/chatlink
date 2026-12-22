import type { Metadata } from "next";
import "../text.css";

export const metadata: Metadata = {
  title: "Print WhatsApp stickers, table tents and notices",
  description: "Print pieces with your WhatsApp QR code and your own words: door sticker, table tent, A5 notice, card or invoice strip, as PDF, SVG or PNG. Free, with no upload.",
  alternates: { canonical: "/print/" },
};

export default function Page() {
  return (
    <main id="main" className="text">
      <div className="text-head">
        <h1>Print it</h1>
      </div>
    </main>
  );
}
