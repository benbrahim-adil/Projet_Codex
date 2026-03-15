"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { cx } from "@/lib/cx";

const items = [
  { href: "/dashboard", label: "Dashboard" },
  { href: "/students", label: "Eleves" },
  { href: "/payments", label: "Paiements" },
  { href: "/reminders", label: "Rappels" },
  { href: "/settings", label: "Reglages" },
];

export function AppNav() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const month = searchParams.get("month");

  return (
    <nav className="scrollbar-thin flex items-center gap-1 overflow-x-auto rounded-2xl border border-slate-200/80 bg-white/80 p-1 text-sm shadow-sm backdrop-blur">
      {items.map((item) => {
        const isActive = pathname === item.href || pathname.startsWith(`${item.href}/`);
        const href = month ? `${item.href}?month=${encodeURIComponent(month)}` : item.href;
        return (
          <Link
            key={item.href}
            href={href}
            className={cx(
              "whitespace-nowrap rounded-xl px-3 py-2 font-semibold transition",
              isActive
                ? "bg-gradient-to-r from-teal-700 to-emerald-600 text-white shadow-[0_10px_25px_-18px_rgba(13,148,136,0.8)]"
                : "text-slate-700 hover:bg-slate-100/70 hover:text-slate-950",
            )}
          >
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
