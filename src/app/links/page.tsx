import type { Metadata } from "next";
import { LinksTool } from "@/tools/links";

export const metadata: Metadata = {
  title: "My saved links",
  description: "Links saved in this browser. Edit, duplicate, export or delete them.",
  robots: { index: false, follow: true },
  alternates: { canonical: "/links/" },
};

export default function Page() {
  return (
    <main id="main">
      <LinksTool />
    </main>
  );
}
