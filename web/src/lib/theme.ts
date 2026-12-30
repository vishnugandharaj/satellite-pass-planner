import { useEffect, useState, useSyncExternalStore } from "react";

const query = (text: string) => {
  const media = window.matchMedia(text);
  const subscribe = (notify: () => void) => {
    media.addEventListener("change", notify);
    return () => media.removeEventListener("change", notify);
  };
  return () => useSyncExternalStore(subscribe, () => media.matches);
};
export const useReducedMotion = query("(prefers-reduced-motion: reduce)");
export const useNarrow = query("(max-width: 767px)");
const useSystemDark = query("(prefers-color-scheme: dark)");

/** Follows the device until the visitor picks a mode. */
export function useTheme() {
  const system = useSystemDark();
  const [choice, setChoice] = useState<string | null>(() => {
    try {
      return localStorage.getItem("theme");
    } catch {
      return null;
    }
  });
  const dark = choice ? choice === "dark" : system;
  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
  }, [dark]);
  const toggle = () => {
    const next = dark ? "light" : "dark";
    setChoice(next);
    try {
      localStorage.setItem("theme", next);
    } catch {
      /* private browsing: the choice lasts until the page closes */
    }
  };
  return { dark, toggle };
}

/** Charts are drawn on a canvas, which can't read the page's CSS colours, so these repeat index.css. */
const SUNRISE = {
  light: { ink: "#2e1828", soft: "#6d5058", line: "#efcfb6", surface: "#fff3e8", panel: "#fbdfca", land: "#e2bfa8", taken: "#1f6fd0", missed: "#e8591a", onTaken: "#ffffff", onMissed: "#2e1828" },
  dark: { ink: "#f8edf3", soft: "#c8b3c2", line: "#4a3750", surface: "#251a28", panel: "#3a2a3f", land: "#4a3750", taken: "#5b9ff0", missed: "#ff8a4c", onTaken: "#1b1020", onMissed: "#1b1020" },
};
const DAY = {
  light: { ink: "#0d2a47", soft: "#3a5873", line: "#a5cae8", surface: "#d6eafa", panel: "#edf6fd", land: "#9fc6e3", taken: "#1a5a9a", missed: "#e8591a", onTaken: "#ffffff", onMissed: "#2e1828" },
  dark: { ink: "#e7f1fa", soft: "#a9c1d6", line: "#2a4d6c", surface: "#10273d", panel: "#17334d", land: "#345a7a", taken: "#7db8f5", missed: "#ff8a4c", onTaken: "#1b1020", onMissed: "#1b1020" },
};
/** The story is always night, like the opening. */
export const NIGHT = { ink: "#ffffff", soft: "#cfe2e4", line: "#ffffff30", surface: "#0d4460", panel: "#1a6285", land: "#69a9c4", taken: "#7db8f5", missed: "#ff8a4c", onTaken: "#12292d", onMissed: "#12292d" };
export const chartColours = (section: "sunrise" | "day", dark: boolean) => (section === "day" ? DAY : SUNRISE)[dark ? "dark" : "light"];
export type Colours = typeof NIGHT;
