"use client";

import { useState } from "react";

// A card that expands when clicked anywhere that isn't a control of its own.
// Without `details` it is a plain card.
export function ExpandableCard({
  children,
  details,
}: {
  children: React.ReactNode;
  details: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);

  if (!details) return <li className="card space-y-3">{children}</li>;

  return (
    <li
      className="card cursor-pointer space-y-3 !pb-2 ring-accent/30 transition duration-200 ease-out hover:-translate-y-0.5 hover:shadow-lg hover:ring-1 [&:active:not(:has(a:active,button:active))]:scale-[0.98]"
      onClick={(e) => {
        if ((e.target as Element).closest("a, button, form")) return;
        // don't collapse when the user is selecting text
        if (window.getSelection()?.toString()) return;
        setOpen(!open);
      }}
    >
      {children}
      {open && <div className="page-in border-t border-zinc-200 pt-3">{details}</div>}
      {/* Just a chevron to look at; a button so keyboards can reach it. */}
      <button
        type="button"
        aria-label={open ? "Hide profile" : "Show profile"}
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className="flex w-full cursor-pointer justify-center text-zinc-300"
      >
        <svg
          viewBox="0 0 24 24"
          aria-hidden
          className={`h-5 w-5 transition-transform ${open ? "rotate-180" : ""}`}
          fill="none"
          stroke="currentColor"
          strokeWidth={2.2}
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M6 9l6 6 6-6" />
        </svg>
      </button>
    </li>
  );
}
