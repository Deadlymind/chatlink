import type { Metadata } from "next";
import { Code2 } from "lucide-react";
import { FaqList, JsonLd, PageHeader } from "@/components/page-header";
import { ButtonTool } from "@/components/tool/button-tool";
import { faqJsonLd } from "@/lib/faq";

export const metadata: Metadata = {
  title: "WhatsApp Chat Button for Websites — Free Embed Code",
  description:
    "Add a floating WhatsApp chat button to any website. Choose color, position, size and a welcome message, preview it live and copy lightweight HTML/CSS code. No plugins or trackers.",
  alternates: { canonical: "/website-button" },
};

const FAQ = [
  {
    q: "Does it work with WordPress, Shopify, Wix or Squarespace?",
    a: "Yes. Any platform that lets you add custom HTML to the page footer can use the snippet.",
  },
  {
    q: "Does the button load anything from ChatLink?",
    a: "No. The snippet is self-contained: inline CSS, an inline SVG icon and a few lines of optional JavaScript. It works even if ChatLink goes offline.",
  },
  {
    q: "Is the button accessible?",
    a: "It's a real link with an accessible name, a visible focus ring and respects reduced-motion settings. The welcome bubble can be closed with a button.",
  },
  {
    q: "Can I change it later?",
    a: "Your settings are remembered in this browser. Adjust them here and replace the snippet on your site.",
  },
];

export default function WebsiteButtonPage() {
  return (
    <>
      <JsonLd data={faqJsonLd(FAQ)} />
      <PageHeader
        icon={Code2}
        eyebrow="Website button"
        title="WhatsApp chat button for your website"
        description="Design a floating chat button with an optional welcome bubble, preview it live, and paste a few lines of code into your site."
      />
      <div className="mx-auto max-w-6xl px-4 py-10">
        <ButtonTool />
      </div>
      <section className="mx-auto max-w-6xl px-4 pb-16">
        <h2 className="mb-6 text-xl font-semibold">Website button FAQ</h2>
        <FaqList items={FAQ} />
      </section>
    </>
  );
}
