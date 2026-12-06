"use client";

import { useEffect, useRef, useState } from "react";

type Crag = { id: number; region: string; name: string };

// Multi-select dropdown. Selected ids are posted as `crag` checkboxes.
export function CragPicker({
  crags,
  initial,
}: {
  crags: Crag[];
  initial: number[];
}) {
  const [selected, setSelected] = useState<number[]>(initial);
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const close = (e: MouseEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);

  const toggle = (id: number) =>
    setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
  const regions = [...new Set(crags.map((c) => c.region))];

  return (
    <div ref={root} className="relative space-y-2">
      {selected.map((id) => (
        <input key={id} type="hidden" name="crag" value={id} />
      ))}
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        onKeyDown={(e) => e.key === "Escape" && setOpen(false)}
        className="flex w-full items-center justify-between rounded-lg border border-zinc-300 px-3 py-2 text-left text-sm"
      >
        <span className="text-zinc-600">
          {selected.length ? `${selected.length} selected` : "Choose crags"}
        </span>
        <span aria-hidden>▾</span>
      </button>

      {open && (
        <div
          role="listbox"
          aria-multiselectable="true"
          className="absolute z-10 max-h-72 w-full overflow-auto rounded-lg border border-zinc-300 bg-white shadow-lg"
        >
          {regions.map((region) => (
            <div key={region}>
              <p className="sticky top-0 bg-zinc-50 px-3 py-1 text-xs font-semibold uppercase tracking-wide text-zinc-500">
                {region}
              </p>
              {crags
                .filter((c) => c.region === region)
                .map((c) => (
                  <label
                    key={c.id}
                    role="option"
                    aria-selected={selected.includes(c.id)}
                    className="flex cursor-pointer items-center gap-3 px-3 py-2 text-sm hover:bg-zinc-50"
                  >
                    <input
                      type="checkbox"
                      checked={selected.includes(c.id)}
                      onChange={() => toggle(c.id)}
                      className="h-4 w-4"
                    />
                    {c.name}
                  </label>
                ))}
            </div>
          ))}
        </div>
      )}

      {selected.length > 0 && (
        <ul className="flex flex-wrap gap-2">
          {selected.map((id) => {
            const c = crags.find((x) => x.id === id);
            return (
              c && (
                <li
                  key={id}
                  className="flex items-center gap-2 rounded-full bg-zinc-100 py-1 pl-3 pr-1 text-sm"
                >
                  {c.name}
                  <button
                    type="button"
                    aria-label={`Remove ${c.name}`}
                    onClick={() => toggle(id)}
                    className="h-6 w-6 rounded-full hover:bg-zinc-200"
                  >
                    ×
                  </button>
                </li>
              )
            );
          })}
        </ul>
      )}
    </div>
  );
}
