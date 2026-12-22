"use client";
import { Redo2, Undo2 } from "lucide-react";
import { useCommands } from "@/kit";
import type { Area } from "./seeds";
import { useWork } from "./work";

/**
 * Undo and redo for the parts of the work that can be seen on a page. A step that was made on another page
 * is not offered here: nobody would see what it changed.
 */
export function UndoButtons({ areas }: { areas: readonly Area[] }) {
  const { undo, redo, undoable, redoable } = useWork();
  const [back, forth] = [undoable !== null && areas.includes(undoable), redoable !== null && areas.includes(redoable)];
  useCommands([
    { id: "undo", title: "Undo", group: "Edit", keys: "mod+z", run: undo, when: back },
    { id: "redo", title: "Redo", group: "Edit", keys: ["mod+shift+z", "mod+y"], run: redo, when: forth },
  ]);
  return (
    <div className="undo" role="group" aria-label="Undo and redo">
      <button type="button" className="icon-btn" aria-label="Undo" title="Undo" disabled={!back} onClick={undo}>
        <Undo2 size={22} strokeWidth={2.25} aria-hidden="true" />
      </button>
      <button type="button" className="icon-btn" aria-label="Redo" title="Redo" disabled={!forth} onClick={redo}>
        <Redo2 size={22} strokeWidth={2.25} aria-hidden="true" />
      </button>
    </div>
  );
}
