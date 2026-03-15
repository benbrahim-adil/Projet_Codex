export default function Home() {
  return (
    <div className="min-h-dvh grid place-items-center">
      <div className="rounded-xl border border-zinc-200 bg-white p-6 shadow-sm">
        <h1 className="text-lg font-semibold">SchoolPay</h1>
        <p className="mt-1 text-sm text-zinc-600">
          Ouvrez <span className="font-medium text-zinc-900">/login</span> pour vous connecter.
        </p>
      </div>
    </div>
  );
}
