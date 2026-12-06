"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const TABS = [
  { href: "/recommendations", label: "Recommendations" },
  { href: "/sendmates", label: "Sendmates" },
  { href: "/notifications", label: "Notifications" },
  { href: "/profile", label: "My profile" },
];

export function TabNav({ invites = 0 }: { invites?: number }) {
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
            {t.href === "/notifications" && invites > 0 && (
              <span className="ml-1.5 rounded-full bg-red-600 px-1.5 py-0.5 text-xs font-semibold text-white">
                {invites}
              </span>
            )}
          </Link>
        );
      })}
    </nav>
  );
}
