"use client";
import { Contrast } from "lucide-react";

export function ThemeToggle() {
  const toggle = () => {
    const root = document.documentElement;
    const next = root.dataset.theme === "dark" ? "light" : "dark";
    root.dataset.theme = next;
    try { localStorage.setItem("theme", next); } catch { /* private mode */ }
  };
  return (
    <button type="button" onClick={toggle} aria-label="Switch between light and dark" className="grid h-11 w-11 place-items-center rounded text-body transition-colors duration-150 hover:bg-raised hover:text-ink">
      <Contrast size={18} strokeWidth={1.5} aria-hidden />
    </button>
  );
}
