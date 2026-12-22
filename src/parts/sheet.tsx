"use client";
import { X } from "lucide-react";
import { type ReactNode, useEffect, useId } from "react";
import "./sheet.css";

/** A sheet from the bottom edge of a phone, in the middle of a larger screen. */
export function Sheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  const id = useId();
  useEffect(() => {
    const dialog = document.getElementById(id) as HTMLDialogElement | null;
    if (open && !dialog?.open) dialog?.showModal();
    if (!open && dialog?.open) dialog.close();
  }, [open, id]);
  return (
    // A click beside the sheet closes it; for the keyboard there are Escape and the button.
    <dialog id={id} className="sheet" aria-labelledby={`${id}-title`} onClose={onClose} onClick={(event) => event.target === event.currentTarget && onClose()}>
      {open ? (
        <div>
          <header>
            <h2 id={`${id}-title`}>{title}</h2>
            <button type="button" className="icon-btn" aria-label="Close" onClick={onClose}>
              <X size={24} strokeWidth={2.5} aria-hidden="true" />
            </button>
          </header>
          {children}
        </div>
      ) : null}
    </dialog>
  );
}
