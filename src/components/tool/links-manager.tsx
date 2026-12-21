"use client";

import { plural, t } from "@/i18n";
import { useLocale } from "@/use-locale";

import { useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { Download, Link2, Plus, QrCode, Search, Trash2 } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Flag } from "@/components/tool/country-picker";
import { CopyButton } from "@/components/tool/link-output";
import { LinkActionsMenu } from "@/components/tool/recent-links";
import { clearLinks, linksStore, restoreLinks, useSavedLinks, type SavedLink } from "@/lib/links";
import { toCsv } from "@/lib/csv";
import { downloadBlob, downloadText, slugify } from "@/lib/download";
import { DEFAULT_QR_OPTIONS, toPngBlob } from "@/lib/qr";
import { getCountry } from "@/lib/countries";
import { useHydrated } from "@/lib/storage";
import { cn } from "@/lib/utils";

export function LinksManager() {
  const lang = useLocale();
  const dateFmt = new Intl.DateTimeFormat(lang, { dateStyle: "medium" });
  const links = useSavedLinks();
  const hydrated = useHydrated();
  const [query, setQuery] = useState("");
  const q = query.trim().toLowerCase();
  // Match on the phone number only when the search is a number; "shop 2" must not match every number with a 2.
  const qDigits = /^[\d\s+().-]+$/.test(q) ? q.replace(/\D/g, "") : "";
  const filtered = q
    ? links.filter(
        (l) =>
          l.label.toLowerCase().includes(q) ||
          (qDigits !== "" && l.digits.includes(qDigits)) ||
          l.message.toLowerCase().includes(q),
      )
    : links;

  // Full navigation so the generator reads ?edit= on load.
  // eslint-disable-next-line @next/next/no-location-assign-relative-destination
  const edit = (l: SavedLink) => window.location.assign(`/?edit=${encodeURIComponent(l.id)}${lang === "en" ? "" : "&lang=" + lang}#generator`);

  const exportCsv = () => {
    const csv = toCsv(
      ["name", "country", "e164", "message", "whatsapp_link", "created", "updated"],
      links.map((l) => [
        l.label,
        l.country,
        `+${l.digits}`,
        l.message,
        l.url,
        new Date(l.createdAt).toISOString(),
        new Date(l.updatedAt).toISOString(),
      ]),
    );
    downloadText(csv, "chatlink-saved-links.csv", "text/csv");
  };

  const downloadQr = async (l: SavedLink) => {
    const blob = await toPngBlob(l.url, DEFAULT_QR_OPTIONS, 1024).catch(() => null);
    if (!blob) {
      toast.error(t("This link is too long for a QR code. Shorten the message."));
      return;
    }
    // A label without Latin letters gives an empty slug: then the number names the file.
    downloadBlob(blob, `${slugify(l.label || "", l.digits || "chatlink")}-qr.png`);
  };

  if (!hydrated) {
    return <div className="h-40 animate-pulse rounded-xl bg-muted/60" aria-hidden="true" />;
  }

  if (links.length === 0) {
    return (
      <Card>
        <CardContent className="grid justify-items-center gap-3 py-14 text-center">
          <div className="grid size-12 place-items-center rounded-full bg-accent text-accent-foreground">
            <Link2 className="size-5" />
          </div>
          <h2 className="text-lg font-medium">No saved links yet</h2>
          <p className="max-w-sm text-sm text-muted-foreground">
            Create a link and press “Save link”, or import a list from CSV. Saved links stay in this browser only.
          </p>
          <div className="mt-2 flex flex-wrap justify-center gap-2">
            <Link href="/#generator" className={buttonVariants()}>
              <Plus /> Create a link
            </Link>
            <Link href="/bulk" className={buttonVariants({ variant: "outline" })}>
              Import CSV
            </Link>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="grid gap-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative sm:w-72">
          <Search className="pointer-events-none absolute top-1/2 start-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            aria-label="Search saved links"
            placeholder="Search name, number or message"
            className="ps-9"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        <div className="flex flex-wrap gap-2 sm:ms-auto">
          <Link href="/#generator" className={buttonVariants({ variant: "outline" })}>
            <Plus /> New link
          </Link>
          <Button variant="outline" onClick={exportCsv}>
            <Download /> Export CSV
          </Button>
          <Dialog>
            <DialogTrigger render={<Button variant="ghost" className="text-destructive" />}>
              <Trash2 /> Clear all
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>{plural(links.length, "Delete {count} saved link?", "Delete all {count} saved links?")}</DialogTitle>
                <DialogDescription>
                  They&apos;re only stored in this browser. Export a CSV first if you want a backup.
                </DialogDescription>
              </DialogHeader>
              <DialogFooter>
                <DialogClose render={<Button variant="outline" />}>Cancel</DialogClose>
                <DialogClose
                  render={<Button variant="destructive" />}
                  onClick={() => {
                    const before = linksStore.read();
                    clearLinks();
                    toast(t("All links deleted"), { action: { label: t("Undo"), onClick: () => restoreLinks(before) } });
                  }}
                >
                  Delete all
                </DialogClose>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      <p className="text-sm text-muted-foreground" aria-live="polite">
        {plural(links.length, "{shown} of {count} link", "{shown} of {count} links", { shown: filtered.length })}
      </p>

      <ul className="grid gap-3 md:grid-cols-2">
        {filtered.map((l) => (
          <li key={l.id}>
            <Card size="sm" className="h-full">
              <CardContent className="grid gap-3">
                <div className="flex items-start gap-3">
                  <Flag code={l.country} className="mt-1" />
                  <div className="min-w-0 flex-1">
                    <p translate="no" dir={l.label?.startsWith("+") ? "ltr" : "auto"} className="truncate font-medium">{l.label}</p>
                    <p className="text-xs text-muted-foreground">
                      <bdi translate="no">{getCountry(l.country, lang)?.name}</bdi> · <bdi dir="ltr">+{l.digits}</bdi> · {dateFmt.format(l.updatedAt)}
                    </p>
                  </div>
                  <LinkActionsMenu link={l} onEdit={edit} />
                </div>
                {l.message && (
                  <p translate="no" dir="auto" className="line-clamp-2 rounded-md bg-chat-out/50 px-2.5 py-1.5 text-sm whitespace-pre-line">{l.message}</p>
                )}
                <code dir="ltr" className={cn("block truncate font-mono text-xs text-muted-foreground")} title={l.url}>
                  {l.url}
                </code>
                <div className="flex flex-wrap gap-2">
                  <CopyButton text={l.url} label="Copy link" size="sm" toastMessage="Link copied" />
                  <Button size="sm" variant="ghost" onClick={() => downloadQr(l)}>
                    <QrCode /> QR PNG
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => edit(l)} className="ms-auto">
                    Edit
                  </Button>
                </div>
              </CardContent>
            </Card>
          </li>
        ))}
      </ul>
    </div>
  );
}
