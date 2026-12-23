"use client";
import { useState } from "react";

/** So many rows are drawn at a time; on phones a dozen, so that whatever comes after the list is not a mile away. */
const step = 100;
const few = 12;
const narrow = "(max-width: 820px)";

export type More = { limit: number; /** Phones show all that are drawn. */ whole: boolean; next: () => void };
export function useMore(): More {
  /** Nought is the beginning, when phones show a dozen. */
  const [pages, setPages] = useState(0);
  return {
    limit: step * Math.max(1, pages),
    whole: pages > 0,
    next: () => setPages((now) => (now || !matchMedia(narrow).matches ? Math.max(1, now) + 1 : 1)),
  };
}

/** The way to the rest of a long list. */
export function MoreButton({ more: { limit, whole, next }, count }: { more: More; count: number }) {
  if (count <= (whole ? limit : few)) return null;
  return (
    <button type="button" className={`btn paper${count > limit ? "" : " only-narrow"}`} onClick={next}>
      Show more rows
    </button>
  );
}
