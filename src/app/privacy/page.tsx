import type { Metadata } from "next";
import { DesignNote } from "@/design/DesignSwitch";
import { site } from "@/lib/site";
import "../text.css";
import { ClearWork } from "./clear";

export const metadata: Metadata = {
  title: "Privacy",
  description: "ChatLink works in your browser. No number, no message and no list is sent anywhere, and you can clear what this browser has kept.",
  alternates: { canonical: "/privacy/" },
};

export default function PrivacyPage() {
  return (
    <main id="main" className="text">
      <div className="text-head">
        <h1>Between us</h1>
        <p>Numbers, words, lists and pictures are worked on by your own browser. There is no account, and no server they could be sent to.</p>
      </div>
      <section className="asked" aria-labelledby="keeps">
        <h2 id="keeps">What this browser keeps</h2>
        <div className="kept">
          <ul>
            <li>The link you are working on, with the look of its code and your settings for button, card and print.</li>
            <li>The links you have saved, with their names and folders.</li>
            <li>The list you have opened under Bulk, and the link you have pasted under Read a link.</li>
            <li>If two tabs held different work, the version of the other one, for two weeks.</li>
            <li>The country you chose last, your language, and light or dark.</li>
            <li>A copy of this site, so that it opens without a connection.</li>
          </ul>
          <p>All of it stays on this device. Nobody has a copy, so once it is cleared it is gone. Export your links as a file if they matter to you.</p>
        </div>
      </section>
      <section className="asked" aria-labelledby="clear">
        <h2 id="clear">Clear it</h2>
        <div className="kept">
          <ClearWork />
        </div>
      </section>
      <section className="asked" aria-labelledby="network">
        <h2 id="network">What goes over the network</h2>
        <div className="kept">
          <p>The files of this site come from its web server, which sees the address your request comes from, like every web server. Nothing is added to that: no analytics, no tracking or advertising cookies, no fonts or scripts from other companies.</p>
          <DesignNote />
          <p>When you open a chat, your browser goes to wa.me. From there on it is a matter between you and WhatsApp, which then knows the number and the words of that link.</p>
          <p>“Send to…” opens another Loadout app in a new tab and hands the file over inside your browser. It is not uploaded.</p>
        </div>
      </section>
      <section className="asked" aria-labelledby="gives">
        <h2 id="gives">What a link gives away</h2>
        <div className="kept">
          <p>Whoever has a link or its code can read the number and the words in it. Put nothing into the words that you would not put on the door.</p>
          <p>Nobody counts who opens it. A link from here leads straight to WhatsApp, without a stop in between, and it works as long as the number does.</p>
          <p>Files for your website and contact cards hold the number too, and nothing that reports back.</p>
        </div>
      </section>
      <section className="asked" aria-labelledby="source">
        <h2 id="source">See for yourself</h2>
        <div className="kept">
          <p>The whole source code is open.</p>
          <a className="btn paper" href={site.source}>
            Source on GitHub
          </a>
        </div>
      </section>
    </main>
  );
}
