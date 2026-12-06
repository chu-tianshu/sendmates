// Illustrative only: shows what other climbers will see. Not a real person.
export function SampleProfileCard() {
  return (
    <div className="rounded-xl border border-zinc-200 bg-white p-4 text-sm shadow-sm">
      <p className="mb-3 text-xs font-medium uppercase tracking-wide text-zinc-400">
        Sample profile (not a real person)
      </p>
      <div className="flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-full bg-zinc-200 font-semibold text-zinc-600">
          SC
        </div>
        <div>
          <p className="font-semibold">Sample Climber</p>
          <p className="text-zinc-500">Home region: Las Vegas, NV</p>
        </div>
      </div>
      <dl className="mt-3 space-y-1">
        <div><dt className="inline font-medium">Bio: </dt><dd className="inline text-zinc-600">Weekend boulderer, always up for a project.</dd></div>
        <div><dt className="inline font-medium">Grade range: </dt><dd className="inline text-zinc-600">V4 to V7</dd></div>
        <div><dt className="inline font-medium">Styles: </dt><dd className="inline text-zinc-600">Roof, Compression</dd></div>
        <div><dt className="inline font-medium">Wishlist: </dt><dd className="inline text-zinc-600">Example Problem (V5), Another Example (V6)</dd></div>
        <div><dt className="inline font-medium">Send history: </dt><dd className="inline text-zinc-600">only if they choose to share it</dd></div>
      </dl>
    </div>
  );
}
