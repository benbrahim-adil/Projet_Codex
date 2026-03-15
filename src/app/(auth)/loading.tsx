export default function Loading() {
  return (
    <div className="min-h-dvh grid place-items-center p-6">
      <div className="w-full max-w-md rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm">
        <div className="h-6 w-40 rounded bg-zinc-200/70 animate-pulse" />
        <div className="mt-3 h-4 w-64 rounded bg-zinc-200/60 animate-pulse" />
        <div className="mt-6 space-y-3">
          <div className="h-10 rounded bg-zinc-200/60 animate-pulse" />
          <div className="h-10 rounded bg-zinc-200/60 animate-pulse" />
          <div className="h-10 rounded bg-zinc-200/70 animate-pulse" />
        </div>
      </div>
    </div>
  );
}

