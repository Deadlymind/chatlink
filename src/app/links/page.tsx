import type { Metadata } from "next";
import "../text.css";

export const metadata: Metadata = {
  title: "My saved links",
  description: "Links saved in this browser. Edit, duplicate, export or delete them.",
  robots: { index: false, follow: true },
  alternates: { canonical: "/links/" },
};

export default function Page() {
  return (
    <main id="main" className="text">
      <div className="text-head">
        <h1>My links</h1>
      </div>
    </main>
  );
}
