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
        description="Your links are saved in this browser on this device. Export a CSV file to back them up or move them to another device."
      />
      <div className="mx-auto max-w-6xl px-4 py-10 pb-16">
        <LinksManager />
      </div>
    </>
  );
}
