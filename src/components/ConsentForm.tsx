"use client";

import { useState } from "react";
import { acceptConsentAndSignIn } from "@/app/actions";

export function ConsentForm() {
  const [age, setAge] = useState(false);
  const [consent, setConsent] = useState(false);
  const ready = age && consent;

  return (
    <form action={acceptConsentAndSignIn} className="space-y-4">
      <label className="flex items-start gap-3 text-sm">
        <input
          type="checkbox"
          name="age"
          checked={age}
          onChange={(e) => setAge(e.target.checked)}
          className="mt-1 h-4 w-4"
        />
        <span>I am 18 years old or older.</span>
      </label>
      <label className="flex items-start gap-3 text-sm">
        <input
          type="checkbox"
          name="consent"
          checked={consent}
          onChange={(e) => setConsent(e.target.checked)}
          className="mt-1 h-4 w-4"
        />
        <span>
          I understand and agree that my profile will be discoverable by other
          signed-in Sendmates users, as described above. There is no private
          mode.
        </span>
      </label>
      <button
        type="submit"
        disabled={!ready}
        className="w-full rounded-lg bg-zinc-900 px-4 py-3 text-sm font-medium text-white disabled:cursor-not-allowed disabled:opacity-40"
      >
        Continue with Google
      </button>
      {!ready && (
        <p className="text-xs text-zinc-500">
          Tick both boxes to continue. We never ask you to sign in before you
          have seen this.
        </p>
      )}
    </form>
  );
}
