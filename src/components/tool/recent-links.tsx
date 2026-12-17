"use client";

import Link from "next/link";
import { toast } from "sonner";
import { Copy as CopyIcon, MoreHorizontal, Pencil, Trash2, ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardAction } from "@/components/ui/card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Flag } from "@/components/tool/country-picker";
import { CopyButton } from "@/components/tool/link-output";
import {
  deleteLink,
  duplicateLink,
  linksStore,
  restoreLinks,
  useSavedLinks,
  type SavedLink,
} from "@/lib/links";
import { cn } from "@/lib/utils";

export function removeWithUndo(id: string) {
  const before = linksStore.read();
  deleteLink(id);
  toast("Link deleted", { action: { label: "Undo", onClick: () => restoreLinks(before) } });
}

export function LinkActionsMenu({ link, onEdit }: { link: SavedLink; onEdit: (l: SavedLink) => void }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger render={<Button variant="ghost" size="icon-sm" aria-label={`Actions for ${link.label}`} />}>
        <MoreHorizontal />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-44">
        <DropdownMenuItem onClick={() => onEdit(link)}>
          <Pencil /> Edit
        </DropdownMenuItem>
        <DropdownMenuItem
          onClick={() => {
            duplicateLink(link.id);
            toast.success("Link duplicated");
          }}
        >
          <CopyIcon /> Duplicate
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => window.open(link.url, "_blank", "noopener,noreferrer")}>
          <ExternalLink /> Open chat
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem variant="destructive" onClick={() => removeWithUndo(link.id)}>
          <Trash2 /> Delete
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function RecentLinks({ onEdit, activeId }: { onEdit: (l: SavedLink) => void; activeId: string | null }) {
  const links = useSavedLinks();
  const recent = links.slice(0, 5);

  return (
    <Card size="sm">
      <CardHeader>
        <CardTitle>Saved links</CardTitle>
        {links.length > 0 && (
          <CardAction>
            <Link href="/links" className="text-sm text-primary hover:underline">
              View all ({links.length})
            </Link>
          </CardAction>
        )}
      </CardHeader>
      <CardContent>
        {recent.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Links you save appear here. They&apos;re stored only in this browser.
          </p>
        ) : (
          <ul className="-mx-2 grid grid-cols-1">
            {recent.map((link) => (
              <li
                key={link.id}
                className={cn(
                  "flex items-center gap-2.5 rounded-lg px-2 py-2",
                  activeId === link.id && "bg-accent/60",
                )}
              >
                <Flag code={link.country} />
                <button
                  type="button"
                  className="min-w-0 flex-1 text-left"
                  onClick={() => onEdit(link)}
                  title="Edit this link"
                >
                  <span className="block truncate text-sm font-medium">{link.label}</span>
                  <span className="block truncate font-mono text-xs text-muted-foreground">{link.url}</span>
                </button>
                <CopyButton text={link.url} label="Copy link" size="icon-sm" variant="ghost" toastMessage="Link copied" />
                <LinkActionsMenu link={link} onEdit={onEdit} />
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
