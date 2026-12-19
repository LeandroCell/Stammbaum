import type { Family } from "../../data/types";
import type { PositionedNode } from "../../layout/layout.types";

type Point = [x: number, y: number];

export interface Connector {
  id: string;
  points: Point[];
}

// "elbow" (classic view): the parents are joined, and from the middle of that
// line a right-angled line leads to each child.
// "direct" (round view): each parent has an own straight line to the child.
export type ConnectorStyle = "elbow" | "direct";

// Only draws people the current layout has placed. With `onlyPersonIds`, only
// lines of descent between those people are drawn.
export function buildFamilyConnectors(
  families: Family[],
  nodeById: Map<string, PositionedNode>,
  style: ConnectorStyle,
  onlyPersonIds?: Set<string>
): Connector[] {
  const connectors: Connector[] = [];

  for (const family of families) {
    const place = (ids: string[]) =>
      ids.map((id) => nodeById.get(id)).filter((node): node is PositionedNode => Boolean(node));
    const isWanted = (node: PositionedNode) => !onlyPersonIds || onlyPersonIds.has(node.personId);
    const parents = place(family.partnerIds);
    const shownParents = parents.filter(isWanted);
    const children = place(family.childrenIds).filter(isWanted);
    if (shownParents.length === 0) continue;

    if (style === "direct") {
      for (const parent of shownParents) {
        for (const child of children) {
          connectors.push({
            id: `${family.id}-${parent.personId}-${child.personId}`,
            points: [[parent.x, parent.y], [child.x, child.y]],
          });
        }
      }
      continue;
    }

    if (onlyPersonIds && children.length === 0) continue;
    const [a, b = a] = parents;
    const hub: Point = [(a.x + b.x) / 2, (a.y + b.y) / 2];
    if (shownParents.length >= 2) {
      connectors.push({ id: `${family.id}-parents`, points: [[a.x, a.y], [b.x, b.y]] });
    } else if (parents.length >= 2) {
      connectors.push({ id: `${family.id}-parent`, points: [[shownParents[0].x, shownParents[0].y], hub] });
    }
    for (const child of children) {
      const middleY = (hub[1] + child.y) / 2;
      connectors.push({
        id: `${family.id}-child-${child.personId}`,
        points: [hub, [hub[0], middleY], [child.x, middleY], [child.x, child.y]],
      });
    }
  }

  return connectors;
}

const CORNER = 10;

// Turns the points into an SVG path with rounded corners.
export function toPath(points: Point[]): string {
  let path = `M${points[0]}`;
  for (let i = 1; i < points.length - 1; i++) {
    const corner = points[i];
    const [before, after] = [points[i - 1], points[i + 1]].map((neighbour) => {
      const dx = neighbour[0] - corner[0];
      const dy = neighbour[1] - corner[1];
      const length = Math.hypot(dx, dy);
      const part = length ? Math.min(CORNER, length / 2) / length : 0;
      return [corner[0] + dx * part, corner[1] + dy * part];
    });
    path += `L${before}Q${corner} ${after}`;
  }
  return `${path}L${points[points.length - 1]}`;
}
