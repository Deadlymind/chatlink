import type { Metadata } from "next";
import { exampleTable, exampleWords } from "@/bulk/example";
import { topics } from "@/lib/faq";
import { fallbackCountry } from "@/lib/countries";
import { analyzePhone } from "@/lib/phone";
import { guessColumns, makeRows } from "@/lib/rows";
import { Questions } from "@/parts/questions";
import { QuestionsData } from "@/parts/questions-data";
import { BulkTool } from "@/tools/bulk";

export const metadata: Metadata = {
  title: "Bulk WhatsApp Link Generator from CSV",
  description: "Generate many wa.me click-to-chat links at once from a CSV file. Per-row messages with placeholders, number validation, QR codes and CSV export. Processed locally in your browser.",
  alternates: { canonical: "/bulk/" },
};

const { items } = topics.find(({ id }) => id === "lists") as (typeof topics)[number];
/** The example with its links, so that it stands on the page before the rules for phone numbers have arrived. */
const table = exampleTable();
const first = makeRows(table, { mapping: guessColumns(table), country: fallbackCountry, message: exampleWords(), analyze: analyzePhone });

export default function Page() {
  return (
    <main id="main">
      <QuestionsData items={items} />
      <BulkTool first={first} />
      <section className="asked" aria-labelledby="asked">
        <h2 id="asked">Before you bring your list</h2>
        <Questions items={items} />
      </section>
    </main>
  );
}
