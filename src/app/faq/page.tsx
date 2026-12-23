import type { Metadata } from "next";
import Link from "next/link";
import { topics } from "@/lib/faq";
import { Questions } from "@/parts/questions";
import { QuestionsData } from "@/parts/questions-data";
import "../text.css";

export const metadata: Metadata = {
  title: "Frequently asked questions",
  description: "How WhatsApp links, QR codes, website buttons and lists of links work in ChatLink, how large to print a code, and what is kept on your device.",
  alternates: { canonical: "/faq/" },
};

export default function FaqPage() {
  return (
    <main id="main" className="text">
      <QuestionsData items={topics.flatMap(({ items }) => items)} />
      <div className="text-head">
        <h1>Ask away</h1>
        <p>Tap a question and the answer comes back.</p>
        <nav aria-label="Topics">
          <ul>
            {topics.map(({ id, title }) => (
              <li key={id}>
                <a href={`#${id}`}>{title}</a>
              </li>
            ))}
          </ul>
        </nav>
      </div>
      {topics.map(({ id, title, items }) => (
        <section key={id} id={id} className="asked" aria-labelledby={`${id}-title`}>
          <h2 id={`${id}-title`}>{title}</h2>
          <Questions items={items} />
        </section>
      ))}
      <p className="text-end">
        Still broken? <Link href="/read/">Let the page read your link</Link>
      </p>
    </main>
  );
}
