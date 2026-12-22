"use client";
import { type KeyboardEvent, type ReactNode, useId } from "react";
import "./tabs.css";

/** Tabs after the usual pattern: Tab goes to the chosen one, the arrows walk between them. */
export function Tabs<T extends string>({ label, value, tabs, onPick, children, className = "" }: { label: string; value: T; tabs: readonly { value: T; label: string }[]; onPick: (value: T) => void; children: ReactNode; className?: string }) {
  const id = useId();
  const walk = (event: KeyboardEvent<HTMLDivElement>) => {
    const forward = getComputedStyle(event.currentTarget).direction === "rtl" ? "ArrowLeft" : "ArrowRight";
    const step = event.key === forward ? 1 : event.key === "ArrowLeft" || event.key === "ArrowRight" ? -1 : 0;
    if (!step) return;
    event.preventDefault();
    const at = tabs.findIndex((tab) => tab.value === value);
    const next = tabs[(at + step + tabs.length) % tabs.length].value;
    onPick(next);
    document.getElementById(`${id}-${next}`)?.focus();
  };
  return (
    <div className={`tabs ${className}`}>
      <div role="tablist" aria-label={label} onKeyDown={walk}>
        {tabs.map((tab) => (
          <button key={tab.value} id={`${id}-${tab.value}`} type="button" role="tab" aria-selected={tab.value === value} aria-controls={`${id}-panel`} tabIndex={tab.value === value ? 0 : -1} onClick={() => onPick(tab.value)}>
            {tab.label}
          </button>
        ))}
      </div>
      <div role="tabpanel" id={`${id}-panel`} aria-labelledby={`${id}-${value}`}>
        {children}
      </div>
    </div>
  );
}
