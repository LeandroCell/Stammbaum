import { describe, expect, it } from "vitest";
import { contains, frameTree, shiftIntoView, touches, visibleRect } from "./camera";

const card = { width: 200, height: 80 };
const phone = { left: 0, top: 70, width: 360, height: 700 };

describe("frameTree", () => {
  it("centers a small tree in the free area", () => {
    const area = { left: 300, top: 100, width: 1000, height: 600 };
    expect(frameTree([{ x: 0, y: 0 }], { x: 0, y: 0 }, area, card, 20, 0.6)).toEqual({ k: 1, x: 800, y: 400 });
  });

  it("keeps cards readable and the center person in the middle of a wide tree", () => {
    const nodes = [{ x: -1000, y: 0 }, { x: 0, y: 160 }, { x: 1000, y: 0 }];
    const camera = frameTree(nodes, nodes[1], phone, card, 20, 0.6);
    expect(camera.k).toBe(0.6);
    expect(camera.x).toBe(180);
  });

  it("wastes no room beyond the edge of the tree", () => {
    const nodes = [{ x: 0, y: 0 }, { x: 2000, y: 0 }];
    const camera = frameTree(nodes, nodes[0], phone, card, 20, 0.6);
    expect((0 - card.width / 2) * camera.k + camera.x).toBeCloseTo(20);
  });
});

describe("shiftIntoView", () => {
  const camera = { x: 0, y: 0, k: 1 };
  it("leaves a visible card where it is", () => {
    expect(shiftIntoView({ x: 180, y: 300 }, camera, phone, card, 10)).toEqual({ x: 0, y: 0 });
  });
  it("moves a covered card just far enough", () => {
    expect(shiftIntoView({ x: 180, y: 800 }, camera, phone, card, 10)).toEqual({ x: 0, y: -80 });
    expect(shiftIntoView({ x: 50, y: 70 }, camera, phone, card, 10)).toEqual({ x: 60, y: 50 });
  });
});

describe("visibleRect", () => {
  it("covers the window in tree coordinates", () => {
    const rect = visibleRect({ x: 100, y: 50, k: 0.5 }, 400, 300);
    expect(rect).toEqual({ left: -200, top: -100, right: 600, bottom: 500 });
    expect(contains(visibleRect({ x: 100, y: 50, k: 0.5 }, 400, 300, 0.5), rect)).toBe(true);
    expect(contains(rect, visibleRect({ x: 90, y: 50, k: 0.5 }, 400, 300))).toBe(false);
  });

  it("includes cards that are only partly visible", () => {
    const rect = { left: 0, top: 0, right: 100, bottom: 100 };
    expect(touches(rect, { x: -100, y: 50 }, card)).toBe(true);
    expect(touches(rect, { x: -101, y: 50 }, card)).toBe(false);
    expect(touches(rect, { x: 50, y: 141 }, card)).toBe(false);
  });
});
