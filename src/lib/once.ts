let last = { what: "", at: Number.NEGATIVE_INFINITY };

/**
 * False for the second click of a double click, and for every further one that comes as fast. `what` names the
 * thing that must not happen twice: another button still works at once.
 */
export function once(what: string, now = performance.now()): boolean {
  const again = last.what === what && now - last.at < 700;
  last = { what, at: now };
  return !again;
}
