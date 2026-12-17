import type { Metadata } from "next";
import { Bookmark } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { LinksManager } from "@/components/tool/links-manager";

export const metadata: Metadata = {
  title: "My saved links",
  description: "Links saved in this browser. Edit, duplicate, export or delete them.",
  robots: { index: false, follow: true },
  alternates: { canonical: "/links" },
};

export default function LinksPage() {
  return (
    <>
      <PageHeader
        icon={Bookmark}
        eyebrow="Saved on this device"
        title="My saved links"
        description="Everything here lives in your browser's local storage — nobody else can see it. Export a CSV to keep a backup or move to another device."
      />
      <div className="mx-auto max-w-6xl px-4 py-10 pb-16">
        <LinksManager />
      </div>
    </>
  );
}
