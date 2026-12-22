import { useCallback, useLayoutEffect, useRef, useState, type RefObject } from "react";
import * as d3 from "d3";
import { allowsMotion } from "../../theme/useIsPhone";
import { computeFitTransform } from "./fitTransform";
import { contains, frameTree, shiftIntoView, visibleRect, type CardSize, type FreeArea, type Rect } from "./camera";

const MOVE_MS = 450;
const ZOOM_MS = 200;
// A tree that is still too large at the smallest scale may get even smaller.
const SMALLEST_SCALE = 0.1;
const LARGEST_SCALE = 2;
// Cards are drawn this many windows beyond the edge of the window.
const EXTRA_WINDOWS = 0.5;

interface Position {
  x: number;
  y: number;
}

interface Insets {
  left: number;
  top: number;
  bottom: number;
}

interface CameraOptions {
  rootRef: RefObject<HTMLDivElement>;
  layerRef: RefObject<HTMLDivElement>;
  card: CardSize;
  insets: Insets;
  padding: number;
}

// Moving and zooming changes the layer directly. React only hears about it
// when cards outside the drawn area come into sight.
export function useCamera({ rootRef, layerRef, card, insets, padding }: CameraOptions) {
  const zoomRef = useRef<d3.ZoomBehavior<HTMLDivElement, unknown> | null>(null);
  const [drawnArea, setDrawnArea] = useState<Rect | null>(null);
  const drawnRef = useRef<Rect | null>(null);
  const insetsRef = useRef(insets);
  insetsRef.current = insets;

  const windowSize = useCallback(
    () => ({
      width: rootRef.current?.clientWidth || window.innerWidth,
      height: rootRef.current?.clientHeight || window.innerHeight,
    }),
    [rootRef]
  );

  const freeArea = useCallback((): FreeArea => {
    const { width, height } = windowSize();
    const { left, top, bottom } = insetsRef.current;
    return { left, top, width: width - left, height: height - top - bottom };
  }, [windowSize]);

  const drawAround = useCallback(
    (camera: d3.ZoomTransform) => {
      const { width, height } = windowSize();
      const visible = visibleRect(camera, width, height);
      const drawn = drawnRef.current;
      const isFarTooLarge = drawn && drawn.right - drawn.left > 4 * (visible.right - visible.left);
      if (drawn && contains(drawn, visible) && !isFarTooLarge) return;
      drawnRef.current = visibleRect(camera, width, height, EXTRA_WINDOWS);
      setDrawnArea(drawnRef.current);
    },
    [windowSize]
  );

  useLayoutEffect(() => {
    const root = d3.select(rootRef.current!);
    const zoom = d3
      .zoom<HTMLDivElement, unknown>()
      .scaleExtent([SMALLEST_SCALE, LARGEST_SCALE])
      .clickDistance(6)
      // Dragging may start on a card, but a double click there only selects.
      // d3 reports a double tap with its "touchend".
      .filter((event: MouseEvent) => {
        if (event.type === "dblclick" || event.type === "touchend") return !(event.target as Element).closest("button");
        // d3 needs the window of an event; only events made by scripts lack it.
        return event.type === "wheel" || (!event.ctrlKey && !event.button && Boolean(event.view));
      })
      .on("zoom", ({ transform }: d3.D3ZoomEvent<HTMLDivElement, unknown>) => {
        layerRef.current!.style.transform = `translate(${transform.x}px, ${transform.y}px) scale(${transform.k})`;
        drawAround(transform);
      });
    zoomRef.current = zoom;
    root.call(zoom);
    return () => {
      root.interrupt();
      root.on(".zoom", null);
    };
  }, [rootRef, layerRef, drawAround]);

  useLayoutEffect(() => {
    const onResize = () => drawAround(d3.zoomTransform(rootRef.current!));
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [rootRef, drawAround]);

  const getCamera = useCallback(() => d3.zoomTransform(rootRef.current!), [rootRef]);

  const moveTo = useCallback(
    ({ x, y, k }: { x: number; y: number; k: number }, isAnimated: boolean) => {
      const root = d3.select(rootRef.current!);
      const camera = d3.zoomIdentity.translate(x, y).scale(k);
      root.interrupt();
      if (isAnimated && allowsMotion()) {
        root.transition().duration(MOVE_MS).ease(d3.easeCubicOut).call(zoomRef.current!.transform, camera);
      } else {
        root.call(zoomRef.current!.transform, camera);
      }
    },
    [rootRef]
  );

  const frame = useCallback(
    (nodes: Position[], center: Position, minScale: number, isAnimated: boolean) => {
      const area = freeArea();
      const whole = computeFitTransform(nodes, area.width, area.height, card.width, card.height, padding);
      zoomRef.current!.scaleExtent([Math.min(SMALLEST_SCALE, whole.k), LARGEST_SCALE]);
      moveTo(frameTree(nodes, center, area, card, padding, minScale), isAnimated);
    },
    [moveTo, freeArea, card, padding]
  );

  const show = useCallback(
    (node: Position, isAnimated: boolean) => {
      const camera = getCamera();
      const shift = shiftIntoView(node, camera, freeArea(), card, padding / 2);
      if (shift.x || shift.y) moveTo({ x: camera.x + shift.x, y: camera.y + shift.y, k: camera.k }, isAnimated);
    },
    [getCamera, freeArea, card, padding, moveTo]
  );

  const zoomBy = useCallback(
    (factor: number) => {
      const { left, top, width, height } = freeArea();
      const middle: [number, number] = [left + width / 2, top + height / 2];
      const root = d3.select(rootRef.current!);
      root.interrupt();
      if (allowsMotion()) root.transition().duration(ZOOM_MS).call(zoomRef.current!.scaleBy, factor, middle);
      else root.call(zoomRef.current!.scaleBy, factor, middle);
    },
    [rootRef, freeArea]
  );

  return { drawnArea, getCamera, moveTo, frame, show, zoomBy };
}
