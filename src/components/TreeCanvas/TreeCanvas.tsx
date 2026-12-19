import { useLayoutEffect, useMemo, useRef } from "react";
import { Maximize, Minus, Plus } from "lucide-react";
import type { Person, Family } from "../../data/types";
import type { LayoutFn } from "../../layout/layout.types";
import { lineageOf } from "../../domain/lineage";
import { yearOf } from "../../domain/lifespan";
import { Glass } from "../Glass/Glass";
import { PersonCard, CARD_WIDTH, CARD_HEIGHT } from "../PersonCard/PersonCard";
import { buildFamilyConnectors, toPath, type ConnectorStyle } from "./familyConnectors";
import { touches } from "./camera";
import { useCamera } from "./useCamera";

const CARD = { width: CARD_WIDTH, height: CARD_HEIGHT };
// Below this scale names can no longer be read.
const MIN_READABLE_SCALE = 0.62;
const SMALLEST_SCALE = 0.1;
const BAR_HEIGHT = 76;

interface TreeCanvasProps {
  people: Person[];
  families: Family[];
  centerPersonId: string;
  layoutFn: LayoutFn;
  selectedPersonId: string | null;
  onSelectPerson: (personId: string) => void;
  showSiblings?: boolean;
  edgeStyle?: ConnectorStyle;
  isPhone?: boolean;
  // Room covered by the info panel: on the left, or on a phone at the bottom.
  coveredByPanel?: number;
}

export function TreeCanvas({
  people,
  families,
  centerPersonId,
  layoutFn,
  selectedPersonId,
  onSelectPerson,
  showSiblings = true,
  edgeStyle = "elbow",
  isPhone = false,
  coveredByPanel = 0,
}: TreeCanvasProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const layerRef = useRef<HTMLDivElement>(null);
  const currentYear = new Date().getFullYear();

  const layout = useMemo(
    () => layoutFn(people, families, centerPersonId, { showSiblings }),
    [people, families, centerPersonId, layoutFn, showSiblings]
  );
  const nodeById = useMemo(() => new Map(layout.nodes.map((node) => [node.personId, node])), [layout]);
  const peopleById = useMemo(() => new Map(people.map((person) => [person.id, person])), [people]);
  const firstYear = useMemo(() => {
    const years = layout.nodes.flatMap((node) => yearOf(peopleById.get(node.personId)?.birthDate) ?? []);
    return Math.min(currentYear, ...years);
  }, [layout, peopleById, currentYear]);

  const lineage = useMemo(
    () => lineageOf(families, selectedPersonId ?? centerPersonId, centerPersonId),
    [families, selectedPersonId, centerPersonId]
  );
  const connectors = useMemo(
    () => buildFamilyConnectors(families, nodeById, edgeStyle),
    [families, nodeById, edgeStyle]
  );
  const highlighted = useMemo(
    () => buildFamilyConnectors(families, nodeById, edgeStyle, lineage),
    [families, nodeById, edgeStyle, lineage]
  );

  const { drawnArea, getCamera, moveTo, frame, show, zoomBy } = useCamera({
    rootRef,
    layerRef,
    card: CARD,
    insets: {
      left: isPhone ? 0 : coveredByPanel,
      top: BAR_HEIGHT,
      bottom: isPhone ? coveredByPanel : 0,
    },
    padding: isPhone ? 20 : 56,
  });

  // Frame the tree again when other people are shown, not when a name changes.
  const shownIds = layout.nodes.map((node) => node.personId).join("\n");
  const previousNodes = useRef<typeof nodeById | null>(null);
  useLayoutEffect(() => {
    const before = previousNodes.current;
    const center = nodeById.get(centerPersonId);
    if (!center) return;
    // Start with the new center where it was on the screen before.
    const oldCenter = before?.get(centerPersonId);
    if (oldCenter) {
      const { x, y, k } = getCamera();
      moveTo({ x: x + (oldCenter.x - center.x) * k, y: y + (oldCenter.y - center.y) * k, k }, false);
    }
    frame(layout.nodes, center, MIN_READABLE_SCALE, Boolean(oldCenter));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- see above
  }, [centerPersonId, layoutFn, shownIds, isPhone]);
  useLayoutEffect(() => {
    previousNodes.current = nodeById;
  }, [nodeById]);

  // Turning a phone changes the width; its address bar only the height.
  useLayoutEffect(() => {
    let width = window.innerWidth;
    const onResize = () => {
      if (window.innerWidth === width) return;
      width = window.innerWidth;
      const center = nodeById.get(centerPersonId);
      if (center) frame(layout.nodes, center, MIN_READABLE_SCALE, false);
    };
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [layout, nodeById, centerPersonId, frame]);

  useLayoutEffect(() => {
    const node = selectedPersonId ? nodeById.get(selectedPersonId) : undefined;
    if (node && coveredByPanel) show(node, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only when the panel opens or shows someone else
  }, [selectedPersonId, coveredByPanel]);

  return (
    <>
      <main
        ref={rootRef}
        tabIndex={-1}
        aria-label="Stammbaum"
        data-tree
        className="absolute inset-0 cursor-grab touch-none overflow-clip outline-none select-none active:cursor-grabbing"
        // Keeps the focused card in sight when moving with the Tab key.
        onFocus={(event) => {
          if (!event.target.matches(":focus-visible")) return;
          const node = nodeById.get(event.target.dataset.personId ?? "");
          if (node) show(node, true);
        }}
      >
        <div ref={layerRef} className="absolute left-0 top-0 origin-top-left">
          <svg width="1" height="1" aria-hidden="true" className="absolute overflow-visible fill-none">
            {connectors.map(({ id, points }) => (
              <path key={id} data-connector={id} d={toPath(points)} className="stroke-line" strokeWidth={1.5} />
            ))}
            {highlighted.map(({ id, points }) => (
              <path key={id} data-highlighted={id} d={toPath(points)} className="stroke-accent" strokeWidth={2.5} />
            ))}
          </svg>
          {layout.nodes.map((node) => {
            const person = peopleById.get(node.personId);
            if (!person || (drawnArea && !touches(drawnArea, node, CARD))) return null;
            return (
              <PersonCard
                key={node.personId}
                person={person}
                x={node.x}
                y={node.y}
                isSelected={node.personId === selectedPersonId}
                isOnLine={lineage.has(node.personId)}
                firstYear={firstYear}
                currentYear={currentYear}
                onSelect={onSelectPerson}
              />
            );
          })}
        </div>
      </main>

      <Glass
        role="group"
        aria-label="Ausschnitt"
        className="fixed right-3 bottom-[max(12px,env(safe-area-inset-bottom))] flex flex-col p-1 md:right-4 md:bottom-4"
      >
        <button type="button" onClick={() => zoomBy(1.4)} aria-label="Vergrößern" className="btn btn-icon rounded-[18px]">
          <Plus size={18} strokeWidth={1.75} />
        </button>
        <button type="button" onClick={() => zoomBy(1 / 1.4)} aria-label="Verkleinern" className="btn btn-icon rounded-[18px]">
          <Minus size={18} strokeWidth={1.75} />
        </button>
        <button
          type="button"
          onClick={() => frame(layout.nodes, nodeById.get(centerPersonId)!, SMALLEST_SCALE, true)}
          disabled={layout.nodes.length === 0}
          aria-label="Alles zeigen"
          className="btn btn-icon rounded-[18px]"
        >
          <Maximize size={18} strokeWidth={1.75} />
        </button>
      </Glass>
    </>
  );
}
