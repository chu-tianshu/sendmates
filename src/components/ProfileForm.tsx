"use client";

import { useActionState } from "react";
import { saveProfile } from "@/app/profile/actions";
import type { ProblemOption } from "@/app/profile/actions";
import { GRADES } from "@/lib/grades";
import { ProblemPicker } from "./ProblemPicker";

type Props = {
  styles: { id: number; label: string }[];
  initial: {
    displayName: string;
    styleIds: number[];
    gradeMin: number | null;
    gradeMax: number | null;
    shareHistory: boolean;
    wishlist: ProblemOption[];
    sends: ProblemOption[];
  };
};

const input = "w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm";

export function ProfileForm({ styles, initial }: Props) {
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
        <p className="text-xs text-zinc-500">
          Other signed-in climbers will see this. It doesn&apos;t have to be
          your real name.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="font-semibold">
          Styles <span className="font-normal text-zinc-500">(optional)</span>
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
        <h2 className="font-semibold">
          Project grade range{" "}
          <span className="font-normal text-zinc-500">(optional)</span>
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
        <p className="text-xs text-zinc-500">The grades you&apos;re trying to send right now.</p>
      </section>

      <section className="space-y-2">
        <h2 className="font-semibold">
          Wishlist <span className="font-normal text-zinc-500">(optional)</span>
        </h2>
        <p className="text-xs text-zinc-500">
          Boulder problems you want to send. This is how we find climbers with
          the same goals.
        </p>
        <ProblemPicker name="wishlist" label="your wishlist" initial={initial.wishlist} />
      </section>

      <section className="space-y-2">
        <h2 className="font-semibold">
          Send history <span className="font-normal text-zinc-500">(optional)</span>
        </h2>
        <p className="text-xs text-zinc-500">
          A few problems you&apos;ve already sent. A problem can&apos;t be on
          both lists; send history wins.
        </p>
        <ProblemPicker name="send" label="your send history" initial={initial.sends} />
        <label className="flex items-start gap-3 rounded-lg border border-zinc-200 p-3 text-sm">
          <input
            type="checkbox"
            name="share_history"
            defaultChecked={initial.shareHistory}
            className="mt-1 h-4 w-4"
          />
          <span>
            Show my send history on my profile and use it for matching. Off by
            default; if you leave this off, your sends stay private and
            nothing else changes.
          </span>
        </label>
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
