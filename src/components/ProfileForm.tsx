"use client";

import { useActionState } from "react";
import { saveProfile } from "@/app/profile/actions";
import type { ProblemOption } from "@/app/profile/actions";
import { GRADES } from "@/lib/grades";
import { CragPicker } from "./CragPicker";
import { ProblemPicker } from "./ProblemPicker";

type Props = {
  styles: { id: number; label: string }[];
  crags: { id: number; region: string; name: string }[];
  initial: {
    displayName: string;
    styleIds: number[];
    gradeMin: number | null;
    gradeMax: number | null;
    cragIds: number[];
    heightCm: number | null;
    wingspanCm: number | null;
    wishlist: ProblemOption[];
    sends: ProblemOption[];
  };
};

const input = "w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm";

export function ProfileForm({ styles, crags, initial }: Props) {
  const [state, action, pending] = useActionState(saveProfile, null);

  return (
    <form action={action} className="space-y-8">
      <section className="space-y-2">
        <label htmlFor="display_name" className="block font-semibold">
          Display name <span className="text-red-600">*</span>
        </label>
        <input
          id="display_name"
          name="display_name"
          required
          maxLength={40}
          defaultValue={initial.displayName}
          className={input}
        />
      </section>

      <section className="space-y-2">
        <h2 className="font-semibold">
          Styles
        </h2>
        <div className="flex flex-wrap gap-2">
          {styles.map((s) => (
            <label key={s.id} className="cursor-pointer">
              <input
                type="checkbox"
                name="style"
                value={s.id}
                defaultChecked={initial.styleIds.includes(s.id)}
                className="peer sr-only"
              />
              <span className="inline-block rounded-full border border-zinc-300 px-3 py-1 text-sm peer-checked:border-zinc-900 peer-checked:bg-zinc-900 peer-checked:text-white peer-focus-visible:ring-2 peer-focus-visible:ring-zinc-400">
                {s.label}
              </span>
            </label>
          ))}
        </div>
      </section>

      <section className="space-y-2">
        <h2 className="font-semibold">Height and wingspan</h2>
        <div className="flex items-center gap-3">
          <input
            type="number"
            name="height_cm"
            min={100}
            max={250}
            placeholder="Height (cm)"
            aria-label="Height in centimetres"
            defaultValue={initial.heightCm ?? ""}
            className={input}
          />
          <input
            type="number"
            name="wingspan_cm"
            min={100}
            max={260}
            placeholder="Wingspan (cm)"
            aria-label="Wingspan in centimetres"
            defaultValue={initial.wingspanCm ?? ""}
            className={input}
          />
        </div>
      </section>

      <section className="space-y-2">
        <h2 className="font-semibold">Favorite crags</h2>
        <CragPicker crags={crags} initial={initial.cragIds} />
      </section>

      <section className="space-y-2">
        <h2 className="font-semibold">
          Project grade range{" "}
         
        </h2>
        <div className="flex items-center gap-3">
          <select
            name="grade_min"
            aria-label="Minimum grade"
            defaultValue={initial.gradeMin ?? ""}
            className={input}
          >
            <option value="">Min</option>
            {GRADES.map((g) => (
              <option key={g.value} value={g.value}>{g.label}</option>
            ))}
          </select>
          <span aria-hidden>to</span>
          <select
            name="grade_max"
            aria-label="Maximum grade"
            defaultValue={initial.gradeMax ?? ""}
            className={input}
          >
            <option value="">Max</option>
            {GRADES.map((g) => (
              <option key={g.value} value={g.value}>{g.label}</option>
            ))}
          </select>
        </div>
      </section>

      <section className="space-y-2">
        <h2 className="font-semibold">
          Wishlist
        </h2>
        <ProblemPicker name="wishlist" label="your wishlist" initial={initial.wishlist} />
      </section>

      <section className="space-y-2">
        <h2 className="font-semibold">
          Notable sends
        </h2>
        <ProblemPicker name="send" label="your notable sends" initial={initial.sends} />
      </section>

      {state?.error && (
        <p role="alert" className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">
          {state.error}
        </p>
      )}

      <button
        type="submit"
        disabled={pending}
        className="w-full rounded-lg bg-zinc-900 px-4 py-3 text-sm font-medium text-white disabled:opacity-40"
      >
        {pending ? "Saving…" : "Save profile"}
      </button>
    </form>
  );
}
