import type { Metadata } from "next";
import Link from "next/link";
import "./text.css";

export const metadata: Metadata = { title: "Page not found", robots: { index: false } };

export default function NotFound() {
  return (
    <main id="main" className="text">
      <div className="text-head">
        <h1>No answer</h1>
        <p>There is no page at this address. The link may be old, or a letter is missing.</p>
        <nav aria-label="Ways on">
          <ul>
            <li>
              <Link href="/">Make a link</Link>
            </li>
            <li>
              <Link href="/links/">My links</Link>
            </li>
            <li>
              <Link href="/faq/">Questions</Link>
            </li>
          </ul>
        </nav>
      </div>
    </main>
  );
}
