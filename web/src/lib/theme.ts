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

/** Charts are drawn on a canvas, which can't read the page's CSS colours. */
export const chartColours = (dark: boolean) =>
  dark
    ? { dark: true, ink: "#e9f1f1", soft: "#a3b6b9", line: "#2a3b3e", surface: "#172427", panel: "#1f2f32", land: "#34484b", taken: "#338ced", missed: "#e76624", low: "#1d3550", high: "#5aa6f5" }
    : { dark: false, ink: "#12292d", soft: "#4d6468", line: "#dbe4e4", surface: "#ffffff", panel: "#edf2f2", land: "#c6d4d4", taken: "#257de0", missed: "#f47230", low: "#dcebfd", high: "#1557a5" };
export type Colours = ReturnType<typeof chartColours>;
