import { useEffect, useState } from "react";

// Measures an element's height and keeps it current as it resizes. 0 while nothing is attached.
// Returns a callback ref: pass it as ref={...} and it hands us the element when it mounts or unmounts.
export const useElementHeight = (): [(element: HTMLElement | null) => void, number] => {
  const [element, setElement] = useState<HTMLElement | null>(null);
  const [height, setHeight] = useState(0);

  useEffect(() => {
    if (!element) {
      setHeight(0);
      return;
    }
    const measure = () => setHeight(element.offsetHeight);
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    measure();
    return () => observer.disconnect();
  }, [element]);

  return [setElement, height];
};