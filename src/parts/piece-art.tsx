"use client";
import { useId, useMemo } from "react";
import { type Page, pageMarkup, type Piece, short } from "@/print/page";

/** A sheet or a single piece on the screen: the same drawing that goes into the file, only with real text. */
export function PageArt({ page, label, className }: { page: Page; label?: string; className?: string }) {
  const id = useId();
  const markup = useMemo(() => ({ __html: pageMarkup(page, id) }), [page, id]);
  return <svg className={className} data-user-content="" viewBox={`0 0 ${short(page.width)} ${short(page.height)}`} {...(label ? { role: "img", "aria-label": label } : { "aria-hidden": true })} dangerouslySetInnerHTML={markup} />;
}

export function PieceArt({ piece, label, className }: { piece: Piece; label?: string; className?: string }) {
  const page = useMemo<Page>(() => ({ width: piece.width, height: piece.height, placed: [{ piece, x: 0, y: 0 }] }), [piece]);
  return <PageArt page={page} label={label} className={className} />;
}
