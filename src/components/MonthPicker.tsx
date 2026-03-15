"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useTransition } from "react";
import { cx } from "@/lib/cx";

export function MonthPicker({
  month,
  className,
  label = "Mois",
}: {
  month: string;
  className?: string;
  label?: string;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [isPending, startTransition] = useTransition();

  return (
    <label className={cx("flex items-center gap-2 text-sm", className)}>
      <span className="text-xs font-semibold uppercase tracking-wide text-zinc-500">{label}</span>
      <input
        type="month"
        value={month}
        onChange={(e) => {
          const nextMonth = e.target.value;
          startTransition(() => {
            const sp = new URLSearchParams(searchParams);
            sp.set("month", nextMonth);
            sp.delete("toast");
            sp.delete("error");
            router.push(`${pathname}?${sp.toString()}`);
          });
        }}
        className="h-9 rounded-xl border border-slate-200/80 bg-white/90 px-3 text-sm font-semibold text-slate-900 shadow-sm outline-none ring-slate-900/10 focus:ring-4"
        aria-busy={isPending}
      />
    </label>
  );
}
