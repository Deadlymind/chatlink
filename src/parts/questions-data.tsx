import { type Faq, faqJsonLd } from "@/lib/faq";

/** The questions of a page for search engines: exactly those that stand on it. */
export function QuestionsData({ items }: { items: readonly Faq[] }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd(items)).replace(/</g, "\\u003c") }} />;
}
