export function WhyList({ lines }: { lines: string[] }) {
  if (!lines.length) return null;
  return (
    <ul className="space-y-1 rounded-xl bg-zinc-100 px-3 py-2.5 text-sm leading-relaxed text-zinc-900">
      {lines.map((line) => (
        <li key={line}>{line}</li>
      ))}
    </ul>
  );
}
