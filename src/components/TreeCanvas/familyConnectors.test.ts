import { describe, expect, it } from "vitest";
import { buildFamilyConnectors, toPath } from "./familyConnectors";
import type { Family } from "../../data/types";
import type { PositionedNode } from "../../layout/layout.types";

const place = (positions: Record<string, [number, number]>) =>
  new Map(
    Object.entries(positions).map(([personId, [x, y]]): [string, PositionedNode] => [
      personId,
      { personId, x, y, generation: 0 },
    ])
  );
const family: Family = { id: "f", partnerIds: ["father", "mother"], childrenIds: ["a", "b"] };
const positions = place({ father: [100, 0], mother: [-100, 0], a: [-110, 160], b: [110, 160] });

describe("buildFamilyConnectors, classic view", () => {
  it("joins the parents, then leads from their middle to every child", () => {
    expect(buildFamilyConnectors([family], positions, "elbow")).toEqual([
      { id: "f-parents", points: [[100, 0], [-100, 0]] },
      { id: "f-child-a", points: [[0, 0], [0, 80], [-110, 80], [-110, 160]] },
      { id: "f-child-b", points: [[0, 0], [0, 80], [110, 80], [110, 160]] },
    ]);
  });

  it("joins a couple without shown children", () => {
    const couple = place({ father: [100, 0], mother: [-100, 0] });
    expect(buildFamilyConnectors([family], couple, "elbow").map((c) => c.id)).toEqual(["f-parents"]);
  });

  it("starts at the only known parent", () => {
    const connectors = buildFamilyConnectors([family], place({ mother: [-100, 0], a: [0, 160] }), "elbow");
    expect(connectors).toEqual([{ id: "f-child-a", points: [[-100, 0], [-100, 80], [0, 80], [0, 160]] }]);
  });

  it("draws nothing for children without shown parents", () => {
    expect(buildFamilyConnectors([family], place({ a: [0, 0], b: [200, 0] }), "elbow")).toEqual([]);
  });

  it("limits a highlighted line to the people on it", () => {
    const connectors = buildFamilyConnectors([family], positions, "elbow", new Set(["father", "a"]));
    expect(connectors).toEqual([
      { id: "f-parent", points: [[100, 0], [0, 0]] },
      { id: "f-child-a", points: [[0, 0], [0, 80], [-110, 80], [-110, 160]] },
    ]);
  });

  it("highlights no couple without their child", () => {
    expect(buildFamilyConnectors([family], positions, "elbow", new Set(["father", "mother"]))).toEqual([]);
  });
});

describe("buildFamilyConnectors, round view", () => {
  it("joins every parent directly with the child, but not the parents", () => {
    const oneChild = { ...family, childrenIds: ["a"] };
    expect(buildFamilyConnectors([oneChild], positions, "direct")).toEqual([
      { id: "f-father-a", points: [[100, 0], [-110, 160]] },
      { id: "f-mother-a", points: [[-100, 0], [-110, 160]] },
    ]);
  });

  it("highlights only the wanted parent", () => {
    const connectors = buildFamilyConnectors([family], positions, "direct", new Set(["mother", "b"]));
    expect(connectors.map((c) => c.id)).toEqual(["f-mother-b"]);
  });
});

describe("toPath", () => {
  it("draws a straight line", () => {
    expect(toPath([[0, 0], [5, 5]])).toBe("M0,0L5,5");
  });

  it("rounds corners, less on short pieces, and survives repeated points", () => {
    expect(toPath([[0, 0], [0, 80], [100, 80]])).toBe("M0,0L0,70Q0,80 10,80L100,80");
    expect(toPath([[0, 0], [0, 80], [8, 80]])).toBe("M0,0L0,70Q0,80 4,80L8,80");
    expect(toPath([[0, 0], [0, 80], [0, 80], [0, 160]])).not.toContain("NaN");
  });
});
