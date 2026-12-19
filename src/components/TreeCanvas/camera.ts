import { computeFitTransform, type FitTransform } from "./fitTransform";

interface Position {
  x: number;
  y: number;
}

// The part of the screen that bars and panels leave free.
export interface FreeArea {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface CardSize {
  width: number;
  height: number;
}

// Shows everyone if the cards stay readable that way. Otherwise the cards
// keep `minScale`, with the center person as close to the middle as possible
// without wasting room beyond the edge of the tree.
export function frameTree(
  nodes: Position[],
  center: Position,
  area: FreeArea,
  card: CardSize,
  padding: number,
  minScale: number
): FitTransform {
  const fit = computeFitTransform(nodes, area.width, area.height, card.width, card.height, padding);
  if (fit.k >= minScale || nodes.length === 0) return { ...fit, x: fit.x + area.left, y: fit.y + area.top };

  function frame(axis: "x" | "y", start: number, size: number, cardSize: number): number {
    const values = nodes.map((node) => node[axis] * minScale);
    const half = (cardSize / 2) * minScale;
    const low = Math.min(...values) - half;
    const high = Math.max(...values) + half;
    if (high - low <= size - 2 * padding) return start + size / 2 - (low + high) / 2;
    const wanted = start + size / 2 - center[axis] * minScale;
    return Math.max(start + size - padding - high, Math.min(start + padding - low, wanted));
  }
  return {
    k: minScale,
    x: frame("x", area.left, area.width, card.width),
    y: frame("y", area.top, area.height, card.height),
  };
}

// How far to move the tree so that a card is completely in the free area.
export function shiftIntoView(
  node: Position,
  camera: FitTransform,
  area: FreeArea,
  card: CardSize,
  margin: number
): Position {
  function shift(position: number, half: number, start: number, size: number): number {
    const tooFarBefore = start + margin - (position - half);
    const tooFarAfter = position + half - (start + size - margin);
    return tooFarBefore > 0 ? tooFarBefore : tooFarAfter > 0 ? -tooFarAfter : 0;
  }
  const { x, y, k } = camera;
  return {
    x: shift(node.x * k + x, (card.width / 2) * k, area.left, area.width),
    y: shift(node.y * k + y, (card.height / 2) * k, area.top, area.height),
  };
}

export interface Rect {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

// The part of the tree visible in the window, widened by `extra` windows on
// each side so that small movements need no new cards.
export function visibleRect(camera: FitTransform, width: number, height: number, extra = 0): Rect {
  return {
    left: (-extra * width - camera.x) / camera.k,
    top: (-extra * height - camera.y) / camera.k,
    right: ((1 + extra) * width - camera.x) / camera.k,
    bottom: ((1 + extra) * height - camera.y) / camera.k,
  };
}

export function contains(outer: Rect, inner: Rect): boolean {
  return (
    outer.left <= inner.left && outer.top <= inner.top && outer.right >= inner.right && outer.bottom >= inner.bottom
  );
}

export function touches(rect: Rect, node: Position, card: CardSize): boolean {
  return (
    node.x + card.width / 2 >= rect.left &&
    node.x - card.width / 2 <= rect.right &&
    node.y + card.height / 2 >= rect.top &&
    node.y - card.height / 2 <= rect.bottom
  );
}
