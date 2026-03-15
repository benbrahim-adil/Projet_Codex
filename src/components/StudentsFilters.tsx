"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

type StudentsFiltersProps = {
  month: string;
  q: string;
  status: string;
  className: string;
  classOptions: string[];
  rowsCount: number;
  totalStudents: number;
};

function toValue(value: string | null | undefined) {
  return value ?? "";
}

export function StudentsFilters({
  month,
  q,
  status,
  className,
  classOptions,
  rowsCount,
  totalStudents,
}: StudentsFiltersProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [isPending, startTransition] = useTransition();

  const [query, setQuery] = useState(q);
  const [statusValue, setStatusValue] = useState(status);
  const [classValue, setClassValue] = useState(className);

  useEffect(() => {
    setQuery(q);
  }, [q]);

  useEffect(() => {
    setStatusValue(status);
  }, [status]);

  useEffect(() => {
    setClassValue(className);
  }, [className]);

  const baseParams = useMemo(() => {
    const sp = new URLSearchParams(searchParams);
    sp.set("month", month);
    sp.delete("toast");
    sp.delete("error");
    return sp;
  }, [searchParams, month]);

  function applyParams(next: { q?: string; status?: string; class?: string }) {
    const sp = new URLSearchParams(baseParams);
    const qValue = toValue(next.q ?? query);
    const statusNext = toValue(next.status ?? statusValue);
    const classNext = toValue(next.class ?? classValue);

    if (qValue) sp.set("q", qValue);
    else sp.delete("q");

    if (statusNext) sp.set("status", statusNext);
    else sp.delete("status");

    if (classNext) sp.set("class", classNext);
    else sp.delete("class");

    startTransition(() => {
      router.replace(`${pathname}?${sp.toString()}`);
    });
  }

  useEffect(() => {
    const handle = window.setTimeout(() => {
      applyParams({ q: query });
    }, 350);
    return () => window.clearTimeout(handle);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query]);

  return (
    <div className="grid gap-3 sm:grid-cols-4">
      <label className="block sm:col-span-2">
        <span className="text-xs font-semibold uppercase tracking-wide text-zinc-500">Recherche</span>
        <input
          name="q"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          className="mt-1 h-10 w-full rounded-md border border-zinc-200 bg-white px-3 text-sm font-medium text-zinc-900 shadow-sm outline-none ring-zinc-900/10 focus:ring-4"
          placeholder="Nom ou classe..."
        />
      </label>

      <label className="block sm:col-span-1">
        <span className="text-xs font-semibold uppercase tracking-wide text-zinc-500">Statut</span>
        <select
          name="status"
          value={statusValue}
          onChange={(event) => {
            const next = event.target.value;
            setStatusValue(next);
            applyParams({ status: next });
          }}
          className="mt-1 h-10 w-full rounded-md border border-zinc-200 bg-white px-3 text-sm font-medium text-zinc-900 shadow-sm outline-none ring-zinc-900/10 focus:ring-4"
        >
          <option value="">Tous</option>
          <option value="paid">Paye</option>
          <option value="late">En retard</option>
        </select>
      </label>

      <label className="block sm:col-span-1">
        <span className="text-xs font-semibold uppercase tracking-wide text-zinc-500">Classe</span>
        <select
          name="class"
          value={classValue}
          onChange={(event) => {
            const next = event.target.value;
            setClassValue(next);
            applyParams({ class: next });
          }}
          className="mt-1 h-10 w-full rounded-md border border-zinc-200 bg-white px-3 text-sm font-medium text-zinc-900 shadow-sm outline-none ring-zinc-900/10 focus:ring-4"
        >
          <option value="">Toutes</option>
          {classOptions.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
      </label>

      <div className="sm:col-span-4 flex flex-wrap items-center justify-between gap-2 pt-1 text-sm">
        <div className="text-zinc-600">
          Affichage: <span className="font-semibold text-zinc-950">{rowsCount}</span> / {totalStudents}
        </div>
        <div className="text-xs text-zinc-500">{isPending ? "Mise a jour..." : "Mise a jour automatique"}</div>
      </div>
    </div>
  );
}
