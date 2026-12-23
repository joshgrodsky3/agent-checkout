"use client";

import { useEffect, useRef, useState } from "react";
import { formatTime } from "@/lib/time";

/** Counts up from the time already used. */
export function Clock({ usedMs }: { usedMs: number }) {
  const [ms, setMs] = useState(usedMs);
  const start = useRef(Number.POSITIVE_INFINITY);

  // Each refresh arrives a little late, so it may only move the clock forward.
  // It does that after the computer slept.
  useEffect(() => {
    start.current = Math.min(start.current, performance.now() - usedMs);
  }, [usedMs]);

  useEffect(() => {
    const timer = setInterval(
      () => setMs(performance.now() - start.current),
      100,
    );
    return () => clearInterval(timer);
  }, []);

  return (
    <p role="timer" className="clock">
      {formatTime(ms)}
    </p>
  );
}
