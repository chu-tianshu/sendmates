"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

const EVENT = "profile-save";

export const announceSave = (error: string | null) =>
  window.dispatchEvent(new CustomEvent(EVENT, { detail: error }));

// Lives in the layout, so it can report a save that finishes after the profile
// page has been left.
export function SaveToast() {
  const [toast, setToast] = useState<{ error: string | null } | null>(null);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const show = (e: Event) => {
      const error = (e as CustomEvent<string | null>).detail;
      clearTimeout(timer);
      setToast({ error });
      timer = setTimeout(() => setToast(null), error ? 8000 : 2000);
    };
    window.addEventListener(EVENT, show);
    return () => {
      clearTimeout(timer);
      window.removeEventListener(EVENT, show);
    };
  }, []);

  if (!toast) return null;
  return (
    <div
      role="status"
      className="page-in pointer-events-none fixed inset-x-0 bottom-20 z-50 flex justify-center px-5"
    >
      <p
        className={`pointer-events-auto rounded-full px-4 py-2 text-sm font-medium text-white shadow-lg ${
          toast.error ? "bg-red-600" : "bg-zinc-900/90"
        }`}
      >
        {toast.error ? (
          <>
            Not saved: {toast.error}{" "}
            <Link href="/profile" className="underline">
              Fix
            </Link>
          </>
        ) : (
          "Profile saved"
        )}
      </p>
    </div>
  );
}
