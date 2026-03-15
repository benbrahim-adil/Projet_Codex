import { cx } from "@/lib/cx";

export type FlashMessage = {
  type: "success" | "error" | "info" | "warning";
  title: string;
  description?: string | null;
};

const colorClass: Record<FlashMessage["type"], string> = {
  success: "border-emerald-200/80 bg-emerald-50/80 text-emerald-900",
  error: "border-rose-200/80 bg-rose-50/80 text-rose-900",
  info: "border-slate-200/80 bg-slate-50/80 text-slate-900",
  warning: "border-amber-200/80 bg-amber-50/80 text-amber-900",
};

export function Flash({ message, className }: { message: FlashMessage | null; className?: string }) {
  if (!message) return null;

  return (
    <div className={cx("rounded-2xl border p-4 shadow-sm backdrop-blur", colorClass[message.type], className)}>
      <div className="text-sm font-semibold">{message.title}</div>
      {message.description ? <div className="mt-1 text-sm opacity-90">{message.description}</div> : null}
    </div>
  );
}
