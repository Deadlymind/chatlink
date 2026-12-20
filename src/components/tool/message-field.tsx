"use client";

import { useId, useMemo, useState } from "react";
import { FileText, Wand2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import {
  CATEGORY_LABELS,
  TEMPLATES,
  fillTemplate,
  humanizeVar,
  templateVariables,
  type TemplateCategory,
} from "@/lib/templates";
import { MESSAGE_SOFT_LIMIT } from "@/lib/whatsapp";
import { cn } from "@/lib/utils";

const CATEGORIES = Object.keys(CATEGORY_LABELS) as TemplateCategory[];

export function TemplatePicker({ onPick }: { onPick: (body: string) => void }) {
  const [open, setOpen] = useState(false);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger render={<Button type="button" variant="outline" size="sm" />}>
        <FileText /> Templates
      </PopoverTrigger>
      <PopoverContent align="end" className="w-[min(360px,calc(100vw-2rem))] p-0">
        <Command>
          <CommandInput placeholder="Search templates…" />
          <CommandList className="max-h-80">
            <CommandEmpty>No template found.</CommandEmpty>
            {CATEGORIES.map((cat) => (
              <CommandGroup key={cat} heading={CATEGORY_LABELS[cat]}>
                {TEMPLATES.filter((t) => t.category === cat).map((t) => (
                  <CommandItem
                    key={t.id}
                    value={`${t.title} ${CATEGORY_LABELS[cat]} ${t.id}`}
                    onSelect={() => {
                      onPick(t.body);
                      setOpen(false);
                    }}
                    className="flex-col items-start gap-0.5"
                  >
                    <span className="font-medium">{t.title}</span>
                    <span className="line-clamp-2 text-xs text-muted-foreground">{t.body}</span>
                  </CommandItem>
                ))}
              </CommandGroup>
            ))}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}

export function PlaceholderFiller({ message, onApply }: { message: string; onApply: (v: string) => void }) {
  const vars = useMemo(() => templateVariables(message), [message]);
  const [values, setValues] = useState<Record<string, string>>({});
  if (vars.length === 0) return null;
  // Own entries only: a placeholder named {constructor} or {toString} used to find a built-in function and
  // crash the page on every visit.
  const filledCount = vars.filter((v) => Object.hasOwn(values, v) && values[v].trim()).length;
  return (
    <div className="rounded-lg border border-dashed bg-muted/40 p-3">
      <p className="mb-2 flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
        <Wand2 className="size-3.5" /> Fill in the placeholders
      </p>
      <div className="grid gap-2 sm:grid-cols-2">
        {vars.map((v) => (
          <Input
            key={v}
            aria-label={humanizeVar(v)}
            placeholder={humanizeVar(v)}
            value={Object.hasOwn(values, v) ? values[v] : ""}
            onChange={(e) => setValues((prev) => ({ ...prev, [v]: e.target.value }))}
            className="h-9 bg-background"
          />
        ))}
      </div>
      <Button
        type="button"
        size="sm"
        className="mt-2"
        disabled={filledCount === 0}
        onClick={() => {
          onApply(fillTemplate(message, values));
          setValues({});
        }}
      >
        Apply {filledCount > 0 ? `(${filledCount})` : ""}
      </Button>
    </div>
  );
}

export function MessageField({
  value,
  onChange,
  label = "Prefilled message",
  hint = "Optional. Your customer can edit it before sending.",
}: {
  value: string;
  onChange: (v: string) => void;
  label?: string;
  hint?: string;
}) {
  const id = useId();
  const length = [...value].length;
  return (
    <div className="grid gap-2">
      <div className="flex items-end justify-between gap-2">
        <Label htmlFor={id}>{label}</Label>
        <TemplatePicker onPick={onChange} />
      </div>
      <Textarea
        id={id}
        rows={4}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="Hi! I'd like to know more about…"
        className="min-h-24 resize-y"
        aria-describedby={`${id}-hint`}
      />
      <div id={`${id}-hint`} className="flex justify-between gap-2 text-xs text-muted-foreground">
        <span>{hint}</span>
        <span className={cn("tabular-nums", length > MESSAGE_SOFT_LIMIT && "text-warning")}>
          {length}
          {length > MESSAGE_SOFT_LIMIT ? ` · long messages make dense QR codes` : ""}
        </span>
      </div>
      <PlaceholderFiller key={templateVariables(value).join("|")} message={value} onApply={onChange} />
    </div>
  );
}
