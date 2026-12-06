"use client";

import { useActionState } from "react";
import { saveProfile } from "@/app/(app)/profile/actions";
import type { ProblemOption } from "@/app/(app)/profile/actions";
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
    instagram: string;
    phone: string;
  };
};

const input = "field";

export function ProfileForm({ styles, crags, initial }: Props) {
  const [state, action, pending] = useActionState(saveProfile, null);

  return (
    <form action={action} className="space-y-6">
      <section className="space-y-2">
        <label htmlFor="display_name" className="section-title block">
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
        <h2 className="section-title">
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
              <span className="inline-block rounded-full bg-white px-3.5 py-1.5 text-sm font-medium shadow-[inset_0_0_0_1px_rgba(0,0,0,0.08)] transition active:scale-95 peer-checked:bg-accent peer-checked:text-white peer-checked:shadow-none peer-focus-visible:ring-2 peer-focus-visible:ring-accent/50">
                {s.label}
              </span>
            </label>
          ))}
        </div>
      </section>

      <section className="space-y-2">
        <h2 className="section-title">Height and wingspan</h2>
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
        <h2 className="section-title">Favorite crags</h2>
        <CragPicker crags={crags} initial={initial.cragIds} />
      </section>

      <section className="space-y-2">
        <h2 className="section-title">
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
        <h2 className="section-title">
          Wishlist
        </h2>
        <ProblemPicker name="wishlist" label="your wishlist" initial={initial.wishlist} />
      </section>

      <section className="space-y-2">
        <h2 className="section-title">
          Notable sends
        </h2>
        <ProblemPicker name="send" label="your notable sends" initial={initial.sends} />
      </section>

      <section className="space-y-3 rounded-2xl bg-amber-50 p-5 ring-1 ring-inset ring-amber-300">
        <h2 className="font-semibold text-amber-900">
          <span aria-hidden>🔒</span> Contact info <span className="text-red-600">*</span>
        </h2>
        <p className="text-sm font-medium text-amber-900">
          Not visible to anyone unless you and another climber both agree to
          connect. Until then it stays private.
        </p>
        <p className="text-sm text-amber-900">Add at least one:</p>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="space-y-1 text-sm">
            <span className="font-medium">Instagram</span>
            <input
              name="instagram"
              maxLength={31}
              placeholder="@yourhandle"
              defaultValue={initial.instagram}
              className={`${input} bg-white`}
            />
          </label>
          <label className="space-y-1 text-sm">
            <span className="font-medium">Phone number</span>
            <input
              name="phone"
              type="tel"
              maxLength={20}
              placeholder="+1 555 123 4567"
              defaultValue={initial.phone}
              className={`${input} bg-white`}
            />
          </label>
        </div>
      </section>

      {state?.error && (
        <p role="alert" className="alert-error">
          {state.error}
        </p>
      )}

      <button
        type="submit"
        disabled={pending}
        className="btn-primary btn-block"
      >
        {pending ? "Saving…" : "Save profile"}
      </button>
    </form>
  );
}
