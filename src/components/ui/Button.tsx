import type { ButtonHTMLAttributes } from "react";
import { cx } from "@/lib/cx";

type ButtonVariant = "primary" | "secondary" | "danger" | "success" | "warning";
type ButtonSize = "sm" | "md";

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
};

const variantClass: Record<ButtonVariant, string> = {
  primary:
    "bg-gradient-to-r from-teal-700 to-emerald-600 text-white shadow-[0_12px_25px_-18px_rgba(13,148,136,0.8)] hover:from-teal-600 hover:to-emerald-500",
  secondary: "border border-slate-200/80 bg-white/90 text-slate-900 hover:bg-white",
  danger: "border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100",
  success: "bg-emerald-600 text-white hover:bg-emerald-500",
  warning: "border border-amber-200 bg-amber-50 text-amber-900 hover:bg-amber-100",
};

const sizeClass: Record<ButtonSize, string> = {
  sm: "h-9 px-3",
  md: "h-10 px-4",
};

export function Button({
  variant = "secondary",
  size = "md",
  className,
  type = "button",
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={cx(
        "inline-flex items-center justify-center gap-2 rounded-xl text-sm font-semibold shadow-sm transition",
        "ring-slate-900/10 focus-visible:outline-none focus-visible:ring-4",
        "disabled:pointer-events-none disabled:opacity-60",
        variantClass[variant],
        sizeClass[size],
        className,
      )}
      {...props}
    />
  );
}
