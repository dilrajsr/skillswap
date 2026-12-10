import { useCallback, useEffect, useState } from "react";

// Theme choice: "system" follows the OS setting, "light"/"dark" are fixed.
// The resolved theme goes on <html data-theme="..."> (index.css swaps the colour variables).
// index.html runs the same logic before the first paint so the page never flashes.
const KEY = "skillswap_theme";
const ORDER = ["system", "light", "dark"];
const media = () => window.matchMedia("(prefers-color-scheme: dark)");

function readChoice() {
  try {
    const saved = localStorage.getItem(KEY);
    return ORDER.includes(saved) ? saved : "system";
  } catch {
    return "system";
  }
}

function apply(choice) {
  const dark = choice === "dark" || (choice === "system" && media().matches);
  document.documentElement.dataset.theme = dark ? "dark" : "light";
}

export default function useTheme() {
  const [choice, setChoice] = useState(readChoice);

  useEffect(() => {
    apply(choice);
    try {
      localStorage.setItem(KEY, choice);
    } catch {
      /* private mode: the choice just isn't remembered */
    }
    if (choice !== "system") return;
    // follow the OS while on "system"
    const query = media();
    const onChange = () => apply("system");
    query.addEventListener("change", onChange);
    return () => query.removeEventListener("change", onChange);
  }, [choice]);

  const cycle = useCallback(() => setChoice((c) => ORDER[(ORDER.indexOf(c) + 1) % ORDER.length]), []);

  return { choice, setChoice, cycle };
}
