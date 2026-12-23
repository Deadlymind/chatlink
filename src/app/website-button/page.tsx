import type { Metadata } from "next";
import { topics } from "@/lib/faq";
import { Questions } from "@/parts/questions";
import { QuestionsData } from "@/parts/questions-data";
import { ButtonTool } from "@/tools/button";

export const metadata: Metadata = {
  title: "WhatsApp Chat Button for Websites — Free Embed Code",
  description: "Add a floating WhatsApp chat button to any website. Choose color, position, size and a welcome message, preview it live and copy lightweight HTML/CSS code. No plugins or trackers.",
  alternates: { canonical: "/website-button/" },
};

const { items } = topics.find(({ id }) => id === "button") as (typeof topics)[number];

export default function Page() {
  return (
    <main id="main">
      <QuestionsData items={items} />
      <ButtonTool />
      <section className="asked" aria-labelledby="asked">
        <h2 id="asked">Before it goes online</h2>
        <Questions items={items} />
      </section>
    </main>
  );
}
