function SkeletonCard() {
  return <div className="h-20 rounded-2xl border border-zinc-200 bg-white shadow-sm animate-pulse" />;
}

export default function Loading() {
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="space-y-2">
          <div className="h-7 w-56 rounded bg-zinc-200/70 animate-pulse" />
          <div className="h-4 w-80 rounded bg-zinc-200/60 animate-pulse" />
        </div>
        <div className="h-9 w-40 rounded bg-zinc-200/60 animate-pulse" />
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <SkeletonCard />
        <SkeletonCard />
        <SkeletonCard />
        <SkeletonCard />
        <SkeletonCard />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="h-72 rounded-2xl border border-zinc-200 bg-white shadow-sm animate-pulse" />
        <div className="h-72 rounded-2xl border border-zinc-200 bg-white shadow-sm animate-pulse" />
      </div>
    </div>
  );
}

