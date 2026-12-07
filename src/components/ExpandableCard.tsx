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
      className="card cursor-pointer space-y-3"
      onClick={(e) => {
        if ((e.target as Element).closest("a, button, form")) return;
        // don't collapse when the user is selecting text
        if (window.getSelection()?.toString()) return;
        setOpen(!open);
      }}
    >
      {children}
      {open && <div className="page-in border-t border-zinc-100 pt-3">{details}</div>}
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className="flex w-full cursor-pointer items-center justify-center gap-1 text-xs font-semibold text-accent"
      >
        {open ? "Hide profile" : "View profile"}
        <svg
          viewBox="0 0 24 24"
          aria-hidden
          className={`h-4 w-4 transition-transform ${open ? "rotate-180" : ""}`}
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
