"use client";
import { type ComponentType, type ReactNode, useState } from "react";
import { Sheet } from "@/parts/sheet";
import "./desk.css";

export type MainAction = { label: string; icon?: ComponentType<{ size?: number; strokeWidth?: number; "aria-hidden"?: "true" }>; run: () => void; disabled?: boolean };
export type DeskProps = {
  title: string;
  lead?: ReactNode;
  /** Undo and redo, at the right end of the title. */
  tools?: ReactNode;
  controls: ReactNode;
  stage: ReactNode;
  /** The one thing people come for. It stands at the top of the right column, and at the thumb on phones. */
  main: MainAction;
  /** Everything else that leaves the page, right below. */
  more?: ReactNode;
  /** The customer's side. On phones it opens from the bottom edge. */
  phone: ReactNode;
  phoneTitle?: string;
  className?: string;
};

/** Every tool stands on the same desk: what one changes on the left, the thing itself in the middle, result and customer's phone on the right. */
export function Desk({ title, lead, tools, controls, stage, main, more, phone, phoneTitle = "Customer's phone", className = "" }: DeskProps) {
  const [sheet, setSheet] = useState(false);
  const go = (
    <button type="button" className="btn go" onClick={main.run} disabled={main.disabled}>
      {main.icon ? <main.icon size={22} strokeWidth={2.5} aria-hidden="true" /> : null}
      <span>{main.label}</span>
    </button>
  );
  return (
    <div className={`desk ${className}`}>
      <div className="desk-head">
        <div>
          <h1>{title}</h1>
          {lead ? <p>{lead}</p> : null}
        </div>
        {tools}
      </div>
      <div className="desk-controls">{controls}</div>
      <div className="desk-stage">{stage}</div>
      <aside className="desk-side" aria-label="Result">
        <div className="desk-main">{go}</div>
        {more ? <div className="desk-more">{more}</div> : null}
        <div className="desk-phone">{phone}</div>
      </aside>
      <div className="desk-bar bar">
        {go}
        <button type="button" className="btn paper" onClick={() => setSheet(true)}>
          See it
        </button>
      </div>
      <Sheet open={sheet} onClose={() => setSheet(false)} title={phoneTitle}>
        {phone}
      </Sheet>
    </div>
  );
}
