import Link from "next/link";

export default function NotFound() {
  return (
    <div className="min-h-dvh grid place-items-center p-6">
      <div className="w-full max-w-md rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm">
        <div className="text-sm font-semibold text-zinc-950">Page introuvable</div>
        <div className="mt-1 text-sm text-zinc-600">Le lien n&apos;existe pas ou a ete deplace.</div>
        <div className="mt-4">
          <Link
            href="/dashboard"
            className="inline-flex h-10 items-center justify-center rounded-md bg-zinc-900 px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-zinc-800"
          >
            Retour dashboard
          </Link>
        </div>
      </div>
    </div>
  );
}

