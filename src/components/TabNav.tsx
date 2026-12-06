"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const TABS = [
  { href: "/recommendations", label: "Recommendations" },
  { href: "/sendmates", label: "Sendmates" },
  { href: "/profile", label: "My profile" },
];

export function TabNav() {
  const pathname = usePathname();
  return (
    <nav aria-label="Main" className="flex gap-1 border-b border-zinc-200">
      {TABS.map((t) => {
        const active = pathname === t.href;
        return (
          <Link
            key={t.href}
            href={t.href}
            aria-current={active ? "page" : undefined}
            className={`-mb-px border-b-2 px-4 py-2.5 text-sm font-medium ${
              active
                ? "border-zinc-900 text-zinc-900"
                : "border-transparent text-zinc-500 hover:text-zinc-800"
            }`}
          >
            {t.label}
          </Link>
        );
      })}
    </nav>
  );
}
