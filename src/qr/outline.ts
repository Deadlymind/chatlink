/**
 * Shapes as lists of numbers: the squares of a code, speech bubbles, letters. Screen, SVG,
 * PDF and pictures are all drawn from them.
 *
 * Neighbouring squares of a code are merged into one shape before they are drawn. Drawn one
 * by one, as most generators do it, they leave hairlines at most zoom levels and in most
 * PDF viewers.
 */

/**
 * One flat list of numbers, in modules:
 * 0 x y (move), 1 x y (line), 2 cx cy x y (quarter circle that touches both lines
 * meeting at cx cy, ending at x y), 3 (close).
 */
export type Outline = number[];
const op = { move: 0, line: 1, round: 2, close: 3 } as const;

/** "joined" rounds every free corner and fills the inner ones, so that neighbours flow together. */
export type ModuleShape = "square" | "joined" | "dots";

type Grid = { size: number; dark: (x: number, y: number) => boolean };

// Sides in the order they are walked, with the dark side on the right: top, right, bottom, left.
const walk = [[1, 0], [0, 1], [-1, 0], [0, -1]] as const;
const outward = [[0, -1], [1, 0], [0, 1], [-1, 0]] as const;
// Where each side starts, inside its module.
const from = [[0, 0], [1, 0], [1, 1], [0, 1]] as const;

export function circle(cx: number, cy: number, r: number, inside = false): Outline {
  const [t, b] = inside ? [cy + r, cy - r] : [cy - r, cy + r];
  return [0, cx, t, 2, cx + r, t, cx + r, cy, 2, cx + r, b, cx, b, 2, cx - r, b, cx - r, cy, 2, cx - r, t, cx, t, 3];
}

/** A rectangle with round corners; `inside` turns it round so that it cuts a hole. */
export function box(x: number, y: number, width: number, height: number, r = 0, inside = false): Outline {
  const corners = [[x, y], [x + width, y], [x + width, y + height], [x, y + height]];
  if (inside) corners.reverse();
  return loop(corners.map(([px, py]) => ({ x: px, y: py, r })));
}

/**
 * A speech bubble: three round corners, and the fourth one drawn out into a straight tail that
 * hangs below the bottom edge. `tail` is its length; `side` says at which end it is.
 */
export function bubble(x: number, y: number, width: number, height: number, r: number, tail: number, side: "left" | "right" = "left"): Outline {
  const round = Math.min(r, width / 2, height / 2);
  const right = x + width;
  const bottom = y + height;
  const top = [0, x + round, y, 1, right - round, y, 2, right, y, right, y + round];
  if (side === "left") return [...top, 1, right, bottom - round, 2, right, bottom, right - round, bottom, 1, x + tail, bottom, 1, x, bottom + tail, 1, x, y + round, 2, x, y, x + round, y, 3];
  return [...top, 1, right, bottom + tail, 1, right - tail, bottom, 1, x + round, bottom, 2, x, bottom, x, bottom - round, 1, x, y + round, 2, x, y, x + round, y, 3];
}

type Corner = { x: number; y: number; r: number };

/** A closed run of corners as an outline. */
function loop(corners: readonly Corner[]): Outline {
  const out: Outline = [];
  const count = corners.length;
  const towards = (a: Corner, b: Corner) => {
    const length = Math.abs(b.x - a.x) + Math.abs(b.y - a.y) || 1;
    return [(b.x - a.x) / length, (b.y - a.y) / length];
  };
  let penX = Number.NaN;
  let penY = Number.NaN;
  for (let index = 0; index <= count; index += 1) {
    const at = corners[index % count];
    const [inX, inY] = towards(corners[(index + count - 1) % count], at);
    const [outX, outY] = towards(at, corners[(index + 1) % count]);
    const startX = at.x - inX * at.r;
    const startY = at.y - inY * at.r;
    const endX = at.x + outX * at.r;
    const endY = at.y + outY * at.r;
    if (index === 0) {
      out.push(0, endX, endY);
    } else {
      if (startX !== penX || startY !== penY) out.push(1, startX, startY);
      if (at.r) out.push(2, at.x, at.y, endX, endY);
    }
    penX = endX;
    penY = endY;
  }
  out.push(3);
  return out;
}

/** The outlines of all dark modules of a grid in one shape. */
export function trace({ size, dark }: Grid, shape: ModuleShape): Outline {
  const out: Outline = [];
  const add = (part: Outline) => {
    for (const number of part) out.push(number);
  };
  if (shape === "dots") {
    for (let y = 0; y < size; y += 1) for (let x = 0; x < size; x += 1) if (dark(x, y)) add(circle(x + 0.5, y + 0.5, 0.5));
    return out;
  }
  const free = (x: number, y: number, side: number) => !dark(x + outward[side][0], y + outward[side][1]);
  const bend = shape === "joined" ? 0.5 : 0;
  const seen = new Uint8Array(size * size * 4);
  for (let y0 = 0; y0 < size; y0 += 1) {
    for (let x0 = 0; x0 < size; x0 += 1) {
      if (!dark(x0, y0)) continue;
      for (let side0 = 0; side0 < 4; side0 += 1) {
        if (seen[(y0 * size + x0) * 4 + side0] || !free(x0, y0, side0)) continue;
        const corners: Corner[] = [];
        let x = x0;
        let y = y0;
        let side = side0;
        while (!seen[(y * size + x) * 4 + side]) {
          seen[(y * size + x) * 4 + side] = 1;
          const next = (side + 1) % 4;
          // The corner this side ends in.
          const cx = x + from[next][0];
          const cy = y + from[next][1];
          if (free(x, y, next)) {
            corners.push({ x: cx, y: cy, r: bend });
            side = next;
          } else {
            x += walk[side][0];
            y += walk[side][1];
            if (free(x, y, side)) continue;
            corners.push({ x: cx, y: cy, r: bend });
            x += outward[side][0];
            y += outward[side][1];
            side = (side + 3) % 4;
          }
        }
        if (corners.length) add(loop(corners));
      }
    }
  }
  return out;
}

/** Moves and scales an outline. */
export function place(outline: Outline, dx: number, dy: number, scale = 1): Outline {
  const out: Outline = [];
  for (let at = 0; at < outline.length; ) {
    const kind = outline[at];
    out.push(kind);
    const count = kind === op.close ? 0 : kind === op.round ? 4 : 2;
    for (let step = 1; step <= count; step += 2) out.push(outline[at + step] * scale + dx, outline[at + step + 1] * scale + dy);
    at += count + 1;
  }
  return out;
}

/** Calls back for every command; what drawing on a canvas, writing an SVG and writing a PDF have in common. */
export function follow(
  outline: Outline,
  pen: {
    move: (x: number, y: number) => void;
    line: (x: number, y: number) => void;
    /** From the current point round the corner at cx cy to x y. */
    round: (cx: number, cy: number, x: number, y: number, fromX: number, fromY: number) => void;
    close: () => void;
  },
): void {
  let penX = 0;
  let penY = 0;
  for (let at = 0; at < outline.length; ) {
    const kind = outline[at];
    if (kind === op.move) pen.move((penX = outline[at + 1]), (penY = outline[at + 2]));
    else if (kind === op.line) pen.line((penX = outline[at + 1]), (penY = outline[at + 2]));
    else if (kind === op.round) {
      pen.round(outline[at + 1], outline[at + 2], outline[at + 3], outline[at + 4], penX, penY);
      penX = outline[at + 3];
      penY = outline[at + 4];
    } else pen.close();
    at += kind === op.close ? 1 : kind === op.round ? 5 : 3;
  }
}
