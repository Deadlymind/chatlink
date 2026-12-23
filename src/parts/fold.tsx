import { ChevronDown } from "lucide-react";
import type { ReactNode } from "react";
import "./fold.css";

/** A group of controls that can be folded away. Its heading says what is set, so one knows without opening it. */
export function Fold({ title, note, open = false, children }: { title: string; note?: ReactNode; open?: boolean; children: ReactNode }) {
  return (
    <details className="fold" open={open}>
      <summary>
        <h2>{title}</h2>
        {note ? <span>{note}</span> : null}
        <ChevronDown size={24} strokeWidth={2.5} aria-hidden="true" />
      </summary>
      <div>{children}</div>
    </details>
  );
}
