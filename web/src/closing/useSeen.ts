import { useEffect, useRef, useState } from "react";

/** True once the element has scrolled into view. */
export function useSeen<T extends Element>(amount = 0.4) {
  const ref = useRef<T>(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    if (!ref.current) return;
    const watcher = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        setSeen(true);
        watcher.disconnect();
      }
    }, { threshold: amount });
    watcher.observe(ref.current);
    return () => watcher.disconnect();
  }, [amount]);
  return { ref, seen };
}
