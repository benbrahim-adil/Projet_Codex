"use client";

import Link, { type LinkProps } from "next/link";
import { useSearchParams } from "next/navigation";
import type { ReactNode } from "react";

type MonthLinkProps = LinkProps & {
  className?: string;
  children: ReactNode;
};

function withMonth(href: LinkProps["href"], month: string | null) {
  if (!month) return href;
  if (typeof href !== "string") return href;
  const url = new URL(href, "http://local");
  url.searchParams.set("month", month);
  return `${url.pathname}${url.search}`;
}

export function MonthLink({ href, children, className, ...props }: MonthLinkProps) {
  const searchParams = useSearchParams();
  const month = searchParams.get("month");
  const nextHref = withMonth(href, month);

  return (
    <Link href={nextHref} className={className} {...props}>
      {children}
    </Link>
  );
}
