import Link from "next/link";
import { Scale } from "lucide-react";

const LINKS = [
  { href: "/settlements", label: "All settlements" },
  { href: "/settlements/no-proof", label: "No proof" },
  { href: "/settlements/deadlines", label: "Deadlines" },
  { href: "/match", label: "Match" },
  { href: "/tracker", label: "Tracker" },
  { href: "/admin", label: "Admin" },
  { href: "/privacy", label: "Privacy" },
];

export function Nav() {
  return (
    <header className="border-b border-border bg-card">
      <nav className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3">
        <Link href="/" className="flex items-center gap-2 font-semibold">
          <Scale className="h-5 w-5 text-primary" />
          SettlementFinder
        </Link>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
          {LINKS.map((l) => (
            <Link key={l.href} href={l.href} className="hover:text-foreground">
              {l.label}
            </Link>
          ))}
        </div>
      </nav>
    </header>
  );
}
