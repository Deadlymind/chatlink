"use client";
import Link from "next/link";
import { ReaderIn, ReaderOut, type Sample, useReader } from "@/read/reader";
import "./mend.css";

/** What a link is made of, shown with one that is broken. */
export function Mend({ sample }: { sample: Sample }) {
  const state = useReader(sample);
  return (
    <section id="how-it-works" className="mend" aria-labelledby="mend-title">
      <div>
        <h2 id="mend-title">Three pieces, many ways to break</h2>
        <p>Address, number, words. If one of them is wrong, the chat stays shut or half the words are missing. Paste a link you use today and see.</p>
        <div className="reader">
          <ReaderIn state={state}>
            <Link href="/read/">Read a QR code from a picture</Link>
          </ReaderIn>
          <ReaderOut state={state} />
        </div>
      </div>
    </section>
  );
}
