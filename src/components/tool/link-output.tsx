"use client";

import { t } from "@/i18n";


import { toast } from "sonner";
import { Check, Copy, ExternalLink } from "lucide-react";
import { useState } from "react";
import { Button, buttonVariants } from "@/components/ui/button";
import { copyText } from "@/lib/download";
import { cn } from "@/lib/utils";

export function CopyButton({
  text,
  label = "Copy",
  copiedLabel = "Copied",
  toastMessage,
  variant = "outline",
  size = "default",
  className,
  disabled,
}: {
  text: string;
  label?: string;
  copiedLabel?: string;
  toastMessage?: string;
  variant?: "default" | "outline" | "secondary" | "ghost";
  size?: "default" | "sm" | "lg" | "icon" | "icon-sm";
  className?: string;
  disabled?: boolean;
}) {
  const [copied, setCopied] = useState(false);
  const iconOnly = size === "icon" || size === "icon-sm";
  return (
    <Button
      type="button"
      variant={variant}
      size={size}
      className={className}
      disabled={disabled || !text}
      aria-label={iconOnly ? label : undefined}
      onClick={async () => {
        if (await copyText(text)) {
          setCopied(true);
          if (toastMessage) toast.success(t(toastMessage));
          setTimeout(() => setCopied(false), 1600);
        } else {
          toast.error(t("Copy failed — select the text and copy it manually."));
        }
      }}
    >
      {copied ? <Check /> : <Copy />}
      {!iconOnly && (copied ? copiedLabel : label)}
    </Button>
  );
}

export function LinkOutput({ url, ready }: { url: string; ready: boolean }) {
  return (
    <div className="grid gap-3">
      <div
        className={cn(
          "min-h-12 rounded-lg border bg-muted/50 px-3 py-2.5 font-mono text-[13px] leading-relaxed break-all",
          !ready && "text-muted-foreground",
        )}
        aria-live="polite"
        aria-label="Generated link"
      >
        {ready ? <bdi dir="ltr" translate="no">{url}</bdi> : "https://wa.me/…  (enter a valid number)"}
      </div>
      <div className="grid grid-cols-2 gap-2">
        <CopyButton text={ready ? url : ""} label="Copy link" variant="default" size="lg" toastMessage="Link copied" />
        <a
          href={ready ? url : undefined}
          target="_blank"
          rel="noopener noreferrer"
          aria-disabled={!ready}
          className={cn(buttonVariants({ variant: "outline", size: "lg" }), !ready && "pointer-events-none opacity-50")}
        >
          <ExternalLink /> Open chat
        </a>
      </div>
    </div>
  );
}
