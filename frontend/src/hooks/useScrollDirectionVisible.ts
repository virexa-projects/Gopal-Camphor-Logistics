import { useEffect, useRef, useState } from "react";

interface UseScrollDirectionVisibleOptions {
  enabled: boolean;
  forceVisible?: boolean;
  topThreshold?: number;
  deltaThreshold?: number;
}

/**
 * Tracks window scroll direction for smart auto-hide sticky headers (Rule 1, Rule 3, Rule 6).
 * Returns `true` at the top of the page or when scrolling up; returns `false` when scrolling down.
 */
export function useScrollDirectionVisible({
  enabled,
  forceVisible = false,
  topThreshold = 64,
  deltaThreshold = 8,
}: UseScrollDirectionVisibleOptions): boolean {
  const [scrollVisible, setScrollVisible] = useState(true);
  const lastScrollYRef = useRef(0);

  useEffect(() => {
    if (!enabled || typeof window === "undefined") {
      setScrollVisible(true);
      lastScrollYRef.current = typeof window !== "undefined" ? Math.max(window.scrollY || 0, 0) : 0;
      return;
    }

    lastScrollYRef.current = Math.max(window.scrollY || window.pageYOffset || 0, 0);
    setScrollVisible(true);

    const onScroll = () => {
      const currentY = Math.max(window.scrollY || window.pageYOffset || 0, 0);
      if (currentY <= topThreshold) {
        setScrollVisible(true);
        lastScrollYRef.current = currentY;
        return;
      }

      const delta = currentY - lastScrollYRef.current;
      if (Math.abs(delta) < deltaThreshold) return;

      setScrollVisible(delta < 0);
      lastScrollYRef.current = currentY;
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [enabled, topThreshold, deltaThreshold]);

  return !enabled || forceVisible || scrollVisible;
}

