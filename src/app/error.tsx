"use client";

import { useEffect } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/Button";

export default function RootError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="min-h-dvh grid place-items-center p-6">
      <div className="w-full max-w-md rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm">
        <div className="text-sm font-semibold text-zinc-950">Une erreur est survenue</div>
        <div className="mt-1 text-sm text-zinc-600">Reessayez, ou revenez au dashboard.</div>
        <div className="mt-4 flex flex-wrap gap-2">
          <Button variant="primary" onClick={reset}>
            Reessayer
          </Button>
          <Link
            href="/dashboard"
            className="inline-flex h-10 items-center justify-center rounded-md border border-zinc-200 bg-white px-4 text-sm font-semibold text-zinc-900 shadow-sm hover:bg-zinc-50"
          >
            Aller au dashboard
          </Link>
        </div>
        {error.digest ? <div className="mt-4 text-xs text-zinc-400">Ref: {error.digest}</div> : null}
      </div>
    </div>
  );
}

