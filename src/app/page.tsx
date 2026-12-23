import Link from "next/link";
import { Hero } from "@/home/hero";
import { OpeningLines } from "@/home/lines";
import { Mend } from "@/home/mend";
import { Places } from "@/home/places";
import { homeFaq } from "@/lib/faq";
import { readLink } from "@/lib/inspect";
import { analyzePhone } from "@/lib/phone";
import { site } from "@/lib/site";
import { Questions } from "@/parts/questions";
import { QuestionsData } from "@/parts/questions-data";
import { brokenLink } from "@/read/sample";

const app = {
  "@context": "https://schema.org",
  "@type": "WebApplication",
  name: site.name,
  url: `${site.address}/`,
  description: site.description,
  applicationCategory: "BusinessApplication",
  operatingSystem: "Any",
  offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
};

export default function HomePage() {
  // Read here, while the site is built: the visitor's browser gets the answer and not the rules for all numbers.
  const sample = { text: brokenLink, reading: readLink(brokenLink, "US", analyzePhone) };
  return (
    <main id="main">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(app) }} />
      <QuestionsData items={homeFaq} />
      <Hero />
      <Places />
      <OpeningLines />
      <Mend sample={sample} />
      <section id="faq" className="asked" aria-labelledby="faq-title">
        <div>
          <h2 id="faq-title">Asked before</h2>
          <Link className="btn paper asked-more" href="/faq/">
            All questions
          </Link>
        </div>
        <Questions items={homeFaq} />
      </section>
    </main>
  );
}
