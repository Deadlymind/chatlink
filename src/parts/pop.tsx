"use client";
import { type ReactNode, useEffect, useId, useState } from "react";
import "./pop.css";

/** What the button of a panel needs. The browser opens and closes the panel by itself. */
export type Opener = { popoverTarget: string; "aria-expanded": boolean; "aria-haspopup": "dialog" };

/**
 * A small panel that hangs on its button. On a phone it comes up from the bottom edge instead. It closes on
 * Escape and on a click anywhere else, and the focus goes back to the button.
 */
export function Pop({ label, button, children, className = "", wide = false }: { label: string; button: (opener: Opener) => ReactNode; children: ReactNode | ((close: () => void) => ReactNode); className?: string; wide?: boolean }) {
  const id = useId();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const place = () => {
      const from = document.querySelector(`[popovertarget="${CSS.escape(id)}"]`)?.getBoundingClientRect();
      const box = document.getElementById(id);
      if (!from || !box) return;
      const { offsetWidth: width, offsetHeight: height } = box;
      const edge = 12;
      const rtl = getComputedStyle(box).direction === "rtl";
      const left = Math.min(Math.max(edge, rtl ? from.right - width : from.left), Math.max(edge, document.documentElement.clientWidth - width - edge));
      const [below, above] = [innerHeight - from.bottom - edge * 2, from.top - edge * 2];
      const under = below >= height || below >= above;
      box.style.setProperty("--left", `${left}px`);
      box.style.setProperty("--top", `${under ? from.bottom + 8 : Math.max(edge, from.top - 8 - Math.min(height, above))}px`);
      box.style.setProperty("--room", `${Math.max(160, under ? below : above)}px`);
    };
    // The browser is just about to show it: measured before the next picture, it never stands in the wrong place.
    const frame = requestAnimationFrame(() => {
      place();
      const box = document.getElementById(id);
      (box?.querySelector<HTMLElement>("[data-first]") ?? box?.querySelector<HTMLElement>("input, button, a[href], select, textarea"))?.focus({ preventScroll: true });
    });
    addEventListener("resize", place);
    addEventListener("scroll", place, { passive: true, capture: true });
    return () => {
      cancelAnimationFrame(frame);
      removeEventListener("resize", place);
      removeEventListener("scroll", place, { capture: true });
    };
  }, [open, id]);

  const close = () => document.getElementById(id)?.hidePopover();
  return (
    <>
      {button({ popoverTarget: id, "aria-expanded": open, "aria-haspopup": "dialog" })}
      <div id={id} popover="auto" role="dialog" aria-label={label} className={`pop${wide ? " pop-wide" : ""} ${className}`} onBeforeToggle={(event) => setOpen(event.newState === "open")}>
        {open ? (typeof children === "function" ? children(close) : children) : null}
      </div>
    </>
  );
}
