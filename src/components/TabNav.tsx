"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

type IconProps = { filled: boolean };

const stroke = {
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.8,
  strokeLinecap: "round",
  strokeLinejoin: "round",
} as const;

function Sparkles({ filled }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className="h-7 w-7" aria-hidden {...stroke} fill={filled ? "currentColor" : "none"}>
      <path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3z" />
      <path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8L19 15z" />
    </svg>
  );
}
function People({ filled }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className="h-7 w-7" aria-hidden {...stroke}>
      <circle cx="9" cy="8" r="3.5" fill={filled ? "currentColor" : "none"} />
      <path d="M2.5 20c0-3.6 2.9-6 6.5-6s6.5 2.4 6.5 6" fill={filled ? "currentColor" : "none"} />
      <path d="M16 4.7a3.5 3.5 0 010 6.6M18.5 14.4c1.8.8 3 2.6 3 5.1" />
    </svg>
  );
}
function Bell({ filled }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className="h-7 w-7" aria-hidden {...stroke} fill={filled ? "currentColor" : "none"}>
      <path d="M6 9a6 6 0 1112 0c0 5 2 6.5 2 6.5H4S6 14 6 9z" />
      <path d="M10 19a2 2 0 004 0" />
    </svg>
  );
}
function Person({ filled }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className="h-7 w-7" aria-hidden {...stroke} fill={filled ? "currentColor" : "none"}>
      <circle cx="12" cy="8" r="4" />
      <path d="M4 21c0-4 3.6-6.5 8-6.5s8 2.5 8 6.5" />
    </svg>
  );
}

const TABS = [
  { href: "/recommendations", label: "Recommendations", Icon: Sparkles },
  { href: "/sendmates", label: "Sendmates", Icon: People },
  { href: "/notifications", label: "Notifications", Icon: Bell },
  { href: "/profile", label: "My profile", Icon: Person },
];

export function TabNav({ invites = 0 }: { invites?: number }) {
  const pathname = usePathname();
  return (
    <nav
      aria-label="Main"
      className="sticky top-0 z-40 border-b border-black/5 bg-background/85 px-4 pt-[max(0.75rem,env(safe-area-inset-top))] pb-3 backdrop-blur-xl"
    >
      <div className="mx-auto flex max-w-2xl gap-1 rounded-2xl bg-zinc-200/80 p-1">
        {TABS.map(({ href, label, Icon }) => {
          const active = pathname === href;
          return (
            <Link
              key={href}
              href={href}
              aria-label={label}
              title={label}
              aria-current={active ? "page" : undefined}
              className={`relative flex flex-1 items-center justify-center rounded-xl py-2 transition duration-200 active:scale-95 ${
                active
                  ? "bg-accent text-white shadow-md shadow-accent/30"
                  : "text-zinc-500 hover:bg-white/60 hover:text-zinc-800"
              }`}
            >
              <Icon filled={active} />
              {href === "/notifications" && invites > 0 && (
                <span
                  aria-label={`${invites} pending`}
                  className="absolute top-0.5 left-1/2 ml-1.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-red-500 px-1 text-[11px] font-bold text-white ring-2 ring-white"
                >
                  {invites}
                </span>
              )}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
