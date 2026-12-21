import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";

export function PageHeader({
  icon: Icon,
  eyebrow,
  title,
  description,
  children,
}: {
  icon?: LucideIcon;
  eyebrow?: string;
  title: string;
  description: ReactNode;
  children?: ReactNode;
}) {
  return (
    <section className="hero-glow border-b">
      <div className="mx-auto max-w-6xl px-4 pb-8 pt-10 md:pb-10 md:pt-14">
        {eyebrow && (
          <p className="mb-3 inline-flex items-center gap-2 rounded-full border bg-background/70 px-3 py-1 text-xs font-medium text-muted-foreground">
            {Icon && <Icon className="size-3.5 text-primary" aria-hidden="true" />}
            {eyebrow}
          </p>
        )}
        <h1 translate="no" className="max-w-3xl text-3xl font-semibold tracking-tight text-balance md:text-4xl">{title}</h1>
        <p className="mt-3 max-w-2xl text-base text-pretty text-muted-foreground md:text-lg">{description}</p>
        {children}
      </div>
    </section>
  );
}

export function FaqList({ items }: { items: { q: string; a: string }[] }) {
  return (
    <dl className="grid gap-6 md:grid-cols-2">
      {items.map((item) => (
        <div key={item.q}>
          <dt className="font-medium">{item.q}</dt>
          <dd className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{item.a}</dd>
        </div>
      ))}
    </dl>
  );
}

export function JsonLd({ data }: { data: object }) {
  return (
    <script
      type="application/ld+json"
      // JSON.stringify output with "<" escaped is safe inside a script tag
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }}
    />
  );
}
