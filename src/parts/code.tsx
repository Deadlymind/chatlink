"use client";
import { useId, useMemo } from "react";
import { type Drawing, drawQr, inksOf, isPlain, type Part, partInks, pathData, type QrLook } from "@/qr/draw";
import "./code.css";

/** The code of a text in a certain look, or null when there is too much in it. */
export const useDrawing = (content: string, look: QrLook): Drawing | null => useMemo(() => drawQr(content, look), [content, look]);

/**
 * A code on the screen. With `lit`, only the squares that carry that piece of the link keep their colour:
 * so one sees where in the code the number is.
 */
export function CodeArt({ drawing, label, lit = null, className }: { drawing: Drawing; label: string; lit?: Part | null; className?: string }) {
  const id = useId();
  const { look, size } = drawing;
  const ink = useMemo(() => pathData(drawing.ink), [drawing]);
  const parts = useMemo(() => {
    const { base, tints } = inksOf(drawing);
    return { base, tints: tints.map(({ colour, squares }) => ({ colour, d: pathData(squares) })) };
  }, [drawing]);
  const shown = lit && drawing.squares ? [{ colour: partInks[lit], d: pathData(drawing.squares[lit]) }] : parts.tints;
  const cut = !isPlain(look);
  return (
    <svg className={className} viewBox={`0 0 ${size} ${size}`} role="img" aria-label={label} shapeRendering={cut ? "geometricPrecision" : "crispEdges"}>
      <rect width={size} height={size} fill={look.background} />
      {cut ? (
        <clipPath id={id}>
          <use href={`#${id}-ink`} />
        </clipPath>
      ) : null}
      <path id={cut ? `${id}-ink` : undefined} fill={lit && drawing.squares ? "#c3d3ca" : parts.base} d={ink} />
      {shown.map(({ colour, d }) => (
        <path key={colour} fill={colour} clipPath={cut ? `url(#${id})` : undefined} d={d} />
      ))}
    </svg>
  );
}
