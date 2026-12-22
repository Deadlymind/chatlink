import Link from "next/link";
import { site, tools } from "@/lib/site";
import "./shell.css";

export function Footer() {
  return (
    <footer className="foot">
      <div>
        <p className="foot-promise">Numbers and words stay on your device. Nobody here can read along.</p>
        <nav aria-label="All pages">
          <ul>
            {tools.map(({ href, title }) => (
              <li key={href}>
                <Link href={href}>{title}</Link>
              </li>
            ))}
          </ul>
          <ul>
            <li>
              <Link href="/privacy/">Privacy</Link>
            </li>
            <li>
              <Link href="/faq/">FAQ</Link>
            </li>
            <li>
              <a href={site.source}>Source on GitHub</a>
            </li>
            <li>
              <a href={site.loadout}>More free tools</a>
            </li>
          </ul>
        </nav>
      </div>
      <p className="foot-note">ChatLink is an independent tool and is not affiliated with, endorsed by or sponsored by WhatsApp or Meta Platforms, Inc. WhatsApp is a trademark of its respective owner. ChatLink builds links in the public wa.me format; it does not send messages and cannot check whether a number uses WhatsApp.</p>
    </footer>
  );
}
