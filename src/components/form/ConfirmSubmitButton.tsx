"use client";

import type { ButtonHTMLAttributes } from "react";
import { useFormStatus } from "react-dom";
import { Button } from "@/components/ui/Button";

type ConfirmSubmitButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  confirmText: string;
  pendingText?: string;
  variant?: "primary" | "secondary" | "danger" | "success" | "warning";
  size?: "sm" | "md";
};

export function ConfirmSubmitButton({ confirmText, pendingText, onClick, children, ...props }: ConfirmSubmitButtonProps) {
  const { pending } = useFormStatus();

  return (
    <Button
      type="submit"
      {...props}
      onClick={(e) => {
        onClick?.(e);
        if (e.defaultPrevented) return;
        if (!confirm(confirmText)) e.preventDefault();
      }}
      disabled={props.disabled || pending}
      aria-disabled={props.disabled || pending}
    >
      {pending ? pendingText ?? "En cours..." : children}
    </Button>
  );
}

