import { type Faq, faqJsonLd } from "@/lib/faq";
import "./questions.css";

/** Questions and answers as they would stand in a chat. The first one is open, so that one sees how it works. */
export function Questions({ items, open = 1 }: { items: readonly Faq[]; open?: number }) {
  return (
    <div className="questions">
      {items.map(({ q, a }, at) => (
        <details key={q} open={at < open}>
          <summary>
            <span className="bubble them">{q}</span>
          </summary>
          <p className="bubble you">{a}</p>
        </details>
      ))}
    </div>
  );
}

/** The same questions for search engines: exactly those that stand on the page. */
export function QuestionsData({ items }: { items: readonly Faq[] }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd(items)).replace(/</g, "\\u003c") }} />;
}
