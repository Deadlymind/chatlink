"use client";

import { useLocale } from "@/use-locale";

import { useState } from "react";
import { ArrowRight, Search } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { CopyButton } from "@/components/tool/link-output";
import { CATEGORY_LABELS, localizedTemplates, templateVariables, type TemplateCategory } from "@/lib/templates";
import { cn } from "@/lib/utils";

const CATEGORIES = Object.keys(CATEGORY_LABELS) as TemplateCategory[];

function Highlighted({ body }: { body: string }) {
  const parts = body.split(/(\{[a-z0-9_]+\})/gi);
  return (
    <p translate="no" className="whitespace-pre-line text-sm leading-relaxed">
      {parts.map((part, i) =>
        /^\{[a-z0-9_]+\}$/i.test(part) ? (
          <mark dir="ltr" key={i} className="rounded bg-brand-soft px-1 text-accent-foreground">
            {part}
          </mark>
        ) : (
          <span key={i}>{part}</span>
        ),
      )}
    </p>
  );
}

export function TemplatesBrowser() {
  const [category, setCategory] = useState<TemplateCategory | "all">("all");
  const [query, setQuery] = useState("");
  const lang = useLocale();
  const q = query.trim().toLocaleLowerCase(lang);
  const list = localizedTemplates().filter(
    (t) =>
      (category === "all" || t.category === category) &&
      (!q || [t.title, t.body, ...t.keywords].some((text) => text.toLocaleLowerCase(lang).includes(q))),
  );

  return (
    <div className="grid gap-6">
      <div className="flex flex-col gap-3 md:flex-row md:items-center">
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter by category">
          {(["all", ...CATEGORIES] as const).map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setCategory(c)}
              aria-pressed={category === c}
              className={cn(
                "rounded-full border px-3 py-1.5 text-sm transition",
                category === c ? "border-primary bg-primary text-primary-foreground" : "bg-background hover:bg-muted",
              )}
            >
              {c === "all" ? "All" : CATEGORY_LABELS[c]}
            </button>
          ))}
        </div>
        <div className="relative md:ms-auto md:w-64">
          <Search className="pointer-events-none absolute top-1/2 start-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            aria-label="Search templates"
            placeholder="Search templates"
            className="ps-9"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
      </div>

      {list.length === 0 ? (
        <p className="py-10 text-center text-sm text-muted-foreground">No templates match your search.</p>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {list.map((t) => (
            <Card key={t.id} size="sm" className="flex flex-col">
              <CardHeader>
                <Badge variant="secondary" className="w-fit">{CATEGORY_LABELS[t.category]}</Badge>
                <CardTitle translate="no" className="mt-1">{t.title}</CardTitle>
              </CardHeader>
              <CardContent className="flex-1">
                <Highlighted body={t.body} />
                {templateVariables(t.body).length > 0 && (
                  <p className="mt-2 text-xs text-muted-foreground">Fill the highlighted parts in the generator.</p>
                )}
              </CardContent>
              <CardFooter className="flex-wrap gap-2">
                <CopyButton text={t.body} label="Copy" size="sm" toastMessage="Template copied" />
                <a href={`/?template=${t.id}${lang === "en" ? "" : "&lang=" + lang}#generator`} className={cn(buttonVariants({ size: "sm" }), "ms-auto")}>
                  Use template <ArrowRight className="rtl:rotate-180" />
                </a>
              </CardFooter>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
