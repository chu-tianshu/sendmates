"use client";

import { useEffect, useState } from "react";
import { searchProblems, type ProblemOption } from "@/app/(app)/profile/actions";

// Search-and-pick list of Mountain Project problems. Selected ids are posted
// as hidden inputs under `name`.
export function ProblemPicker({
  name,
  label,
  initial,
}: {
  name: string;
  label: string;
  initial: ProblemOption[];
}) {
  const [selected, setSelected] = useState(initial);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<ProblemOption[]>([]);
  const [searched, setSearched] = useState(false);

  useEffect(() => {
    if (query.trim().length < 2) return;
    let stale = false;
    const t = setTimeout(async () => {
      const r = await searchProblems(query);
      if (!stale) {
        setResults(r);
        setSearched(true);
      }
    }, 250);
    return () => {
      stale = true;
      clearTimeout(t);
    };
  }, [query]);

  const active = query.trim().length >= 2;
  const available = (active ? results : []).filter((r) => !selected.some((s) => s.id === r.id));

  return (
    <div className="space-y-2">
      {selected.map((p) => (
        <input key={p.id} type="hidden" name={name} value={p.id} />
      ))}
      <input
        type="search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder={`Search problems to add to ${label}…`}
        aria-label={`Search problems for ${label}`}
        className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm"
      />
      {available.length > 0 && (
        <ul className="divide-y divide-zinc-200 rounded-lg border border-zinc-200">
          {available.map((p) => (
            <li key={p.id}>
              <button
                type="button"
                onClick={() => {
                  setSelected([...selected, p]);
                  setQuery("");
                }}
                className="flex w-full items-center justify-between px-3 py-2 text-left text-sm hover:bg-zinc-50"
              >
                <span>
                  {p.name}
                  {p.area_name && <span className="text-zinc-500"> · {p.area_name}</span>}
                </span>
                <span className="font-medium">{p.grade_label}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {active && searched && available.length === 0 && (
        <p className="text-xs text-zinc-500">
          No matching problems. The problem catalog covers Red Rock, Moe&apos;s
          Valley and Leavenworth.
        </p>
      )}
      {selected.length > 0 && (
        <ul className="flex flex-wrap gap-2">
          {selected.map((p) => (
            <li
              key={p.id}
              className="flex items-center gap-2 rounded-full bg-zinc-100 py-1 pl-3 pr-1 text-sm"
            >
              {p.name} <span className="font-medium">{p.grade_label}</span>
              <button
                type="button"
                aria-label={`Remove ${p.name}`}
                onClick={() => setSelected(selected.filter((s) => s.id !== p.id))}
                className="h-6 w-6 rounded-full hover:bg-zinc-200"
              >
                ×
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
