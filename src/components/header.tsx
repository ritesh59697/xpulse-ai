import SITE from "@/config/site.json";
import { ThemeToggle } from "./theme-toggle";

const links = [
  { href: "#dry-run", label: "Dry run" },
  { href: "#trades", label: "Trades" },
  { href: "#rules", label: "How it works" },
  { href: SITE.code, label: "Code" },
];

export function Header() {
  return (
    <header className="wrap flex h-16 items-center justify-between">
      <a href="#top" className="flex items-center gap-2.5 text-[17px] font-semibold text-ink">
        <svg height="18" viewBox="0 0 410 300" fill="currentColor" aria-hidden="true">
          <path d="M 15,0 L 75,0 A 15,15 0 0 1 90,15 L 90,60 C 90,80 120,105 150,105 C 180,105 210,80 210,60 L 210,15 A 15,15 0 0 1 225,0 L 285,0 A 15,15 0 0 1 300,15 L 300,75 A 15,15 0 0 1 285,90 L 240,90 C 215,90 195,120 195,150 C 195,180 215,210 240,210 L 285,210 A 15,15 0 0 1 300,225 L 300,285 A 15,15 0 0 1 285,300 L 225,300 A 15,15 0 0 1 210,285 L 210,240 C 210,215 180,195 150,195 C 120,195 90,215 90,240 L 90,285 A 15,15 0 0 1 75,300 L 15,300 A 15,15 0 0 1 0,285 L 0,225 A 15,15 0 0 1 15,210 L 60,210 C 85,210 105,180 105,150 C 105,120 85,90 60,90 L 15,90 A 15,15 0 0 1 0,75 L 0,15 A 15,15 0 0 1 15,0 Z" />
          <rect x="330" width="80" height="300" rx="20" />
        </svg>
        Xpulse AI
      </a>
      <nav aria-label="Main" className="flex items-center gap-6">
        {links.map((l) => (
          <a key={l.href} href={l.href} className="hidden text-[15px] transition-colors duration-150 hover:text-ink md:block">{l.label}</a>
        ))}
        <ThemeToggle />
      </nav>
    </header>
  );
}
