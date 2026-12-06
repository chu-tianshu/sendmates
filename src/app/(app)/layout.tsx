import { TabNav } from "@/components/TabNav";

// Chrome only. Each page checks the session itself, since layouts don't
// re-render on client navigation.
export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto w-full max-w-2xl px-6 pt-8 pb-12">
      <p className="mb-4 text-xl font-semibold tracking-tight">Sendmates</p>
      <TabNav />
      <main className="pt-8">{children}</main>
    </div>
  );
}
