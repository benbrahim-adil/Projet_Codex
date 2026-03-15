"use client";

import { useState } from "react";
import { cx } from "@/lib/cx";

export function ExportButton({
  href,
  children,
  className,
}: {
  href: string;
  children: string;
  className?: string;
}) {
  const [isLoading, setIsLoading] = useState(false);

  return (
    <a
      href={href}
      onClick={() => {
        setIsLoading(true);
        window.setTimeout(() => setIsLoading(false), 1600);
      }}
      className={cx(
        "inline-flex h-10 items-center justify-center rounded-md border border-slate-200/80 bg-white/85 px-4 text-sm font-semibold text-slate-900 shadow-sm backdrop-blur transition",
        isLoading ? "pointer-events-none opacity-60" : "hover:bg-white",
        className,
      )}
      aria-disabled={isLoading}
    >
      {isLoading ? "Preparation..." : children}
    </a>
  );
}
