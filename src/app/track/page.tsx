import TrackClient from "./TrackClient";

export const dynamic = "force-dynamic";

export default function TrackPage() {
  return (
    <div className="min-h-screen bg-navy pb-24 text-slate-100">
      <main className="mx-auto w-full max-w-2xl px-3 pt-6">
        <TrackClient />
      </main>
    </div>
  );
}
