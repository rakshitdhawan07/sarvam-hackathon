"use client";

import { useEffect, useRef, type ReactNode } from "react";

/** Each arc spans the same angle as the ones in the app icon. */
const ARCS = [140, 230, 330, 440, 560, 690].map((r) => {
  const x = r * Math.sin(1), y = r * Math.cos(1);
  return `M${(-x).toFixed(1)} ${(-y).toFixed(1)}A${r} ${r} 0 0 1 ${x.toFixed(1)} ${(-y).toFixed(1)}`;
});

/** The green cloth behind a call, with sound arcs that drift a little with the pointer. */
export default function Scene({ className = "", children }: { className?: string; children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!matchMedia("(pointer: fine) and (prefers-reduced-motion: no-preference)").matches) return;
    let frame = 0, x = 0, y = 0;
    const move = (e: PointerEvent) => {
      x = e.clientX / innerWidth - 0.5;
      y = e.clientY / innerHeight - 0.5;
      frame ||= requestAnimationFrame(() => {
        frame = 0;
        root.current?.style.setProperty("--px", x.toFixed(3));
        root.current?.style.setProperty("--py", y.toFixed(3));
      });
    };
    addEventListener("pointermove", move, { passive: true });
    return () => {
      removeEventListener("pointermove", move);
      cancelAnimationFrame(frame);
    };
  }, []);

  return (
    <div className={`scene ${className}`} ref={root}>
      <div className="arcs" aria-hidden="true">
        <svg viewBox="-700 -700 1400 700">
          {ARCS.map((d, i) => <path key={d} d={d} style={{ "--i": i } as React.CSSProperties} />)}
        </svg>
      </div>
      {children}
    </div>
  );
}
