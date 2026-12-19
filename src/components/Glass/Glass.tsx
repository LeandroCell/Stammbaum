import { forwardRef, useId, useLayoutEffect, useRef, useState, type CSSProperties, type HTMLAttributes } from "react";
import { useGlassStrength } from "../../theme/useGlassStrength";
import { drawLensMap } from "./lensMap";

const CORNER_RADIUS = 22;
const MAX_BEND = 70;

// Only Chromium can bend what is behind an element, and only there it is
// measured that filters cut off at white (see .glass-cuts). Browsers on iPhones call
// themselves "CriOS" and stay with plain blur, like Firefox and Safari.
const isChromium = /Chrome\//.test(navigator.userAgent) && typeof ResizeObserver !== "undefined";

interface GlassProps extends HTMLAttributes<HTMLElement> {
  as?: "div" | "nav" | "aside";
  // Bends the background at the edges like a thick pane.
  refracts?: boolean;
}

export const Glass = forwardRef<HTMLElement, GlassProps>(function Glass(
  { as = "div", refracts = false, className = "", style, children, ...rest },
  forwardedRef
) {
  const Tag = as as "div";
  const ownRef = useRef<HTMLDivElement | null>(null);
  const filterId = useId().replace(/:/g, "");
  const strength = useGlassStrength((s) => s.strength);
  const [lens, setLens] = useState<{ width: number; height: number; map: string } | null>(null);
  const isActive = refracts && isChromium;

  useLayoutEffect(() => {
    if (!isActive) return setLens(null);
    const observer = new ResizeObserver(() => {
      const { offsetWidth: width, offsetHeight: height } = ownRef.current!;
      const map = width && height ? drawLensMap(width, height, CORNER_RADIUS) : null;
      setLens(map ? { width, height, map } : null);
    });
    observer.observe(ownRef.current!);
    return () => observer.disconnect();
  }, [isActive]);

  const isBent = lens !== null && strength > 0;
  return (
    <Tag
      {...rest}
      ref={(element) => {
        ownRef.current = element;
        if (typeof forwardedRef === "function") forwardedRef(element);
        else if (forwardedRef) forwardedRef.current = element;
      }}
      className={`glass ${isChromium ? "glass-cuts" : ""} rounded-[22px] ${className}`}
      style={isBent ? ({ ...style, "--lens": `url(#${filterId})` } as CSSProperties) : style}
    >
      {isBent && (
        <svg width="0" height="0" className="absolute" aria-hidden="true">
          <filter
            id={filterId}
            x="0"
            y="0"
            width={lens.width}
            height={lens.height}
            filterUnits="userSpaceOnUse"
            colorInterpolationFilters="sRGB"
          >
            <feImage href={lens.map} x="0" y="0" width={lens.width} height={lens.height} result="map" />
            <feDisplacementMap
              in="SourceGraphic"
              in2="map"
              scale={(strength / 100) * MAX_BEND}
              xChannelSelector="R"
              yChannelSelector="G"
            />
          </filter>
        </svg>
      )}
      {children}
    </Tag>
  );
});
