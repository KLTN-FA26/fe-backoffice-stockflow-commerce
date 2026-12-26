/** Gióng khi kéo: mép và tâm của khung đang kéo bắt vào mép và tâm của các phần khác. */

import type { Box } from "./text-doc";

export interface Snapped {
  dx: number;
  dy: number;
  /** Đường gióng đang bắt (toạ độ mm). */
  x: number | null;
  y: number | null;
}

const stops = (from: number, size: number) => [from, from + size / 2, from + size];

function nearest(own: readonly number[], others: readonly number[], within: number) {
  let best: { by: number; at: number } | null = null;
  for (const stop of own)
    for (const at of others) {
      const by = at - stop;
      if (Math.abs(by) <= within && (!best || Math.abs(by) < Math.abs(best.by))) best = { by, at };
    }
  return best;
}

export function snapMove(
  box: Box,
  others: readonly Box[],
  move: { dx: number; dy: number },
  within: number,
): Snapped {
  const x = nearest(
    stops(box.x + move.dx, box.width),
    others.flatMap((other) => stops(other.x, other.width)),
    within,
  );
  const y = nearest(
    stops(box.y + move.dy, box.height),
    others.flatMap((other) => stops(other.y, other.height)),
    within,
  );
  return {
    dx: move.dx + (x?.by ?? 0),
    dy: move.dy + (y?.by ?? 0),
    x: x?.at ?? null,
    y: y?.at ?? null,
  };
}
