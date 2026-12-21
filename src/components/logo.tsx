import { cn } from "@/lib/utils";

export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true" className={cn("size-7", className)}>
      <rect width="32" height="32" rx="9" className="fill-primary" />
      <path
        d="M9.5 22.5 10.6 19A7.5 7.5 0 1 1 13.4 21.6Z"
        fill="none"
        className="stroke-primary-foreground"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <path
        d="M14 15.2h4.4M16.2 13v4.4"
        className="stroke-primary-foreground"
        strokeWidth="2"
        strokeLinecap="round"
        transform="rotate(45 16.2 15.2)"
      />
    </svg>
  );
}

export function Logo({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2 font-semibold tracking-tight", className)}>
      <LogoMark />
      <span translate="no" dir="ltr" className="text-lg">
        Chat<span className="text-primary">Link</span>
      </span>
    </span>
  );
}
