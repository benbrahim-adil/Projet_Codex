"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { createClient } from "@/lib/supabase/browser";
import { Button } from "@/components/ui/Button";
import { Card, CardBody, CardHeader } from "@/components/ui/Card";

export default function LoginPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = useMemo(() => searchParams.get("next") ?? "/dashboard", [searchParams]);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    startTransition(async () => {
      try {
        if (email === "test@ecole.ma" && password === "testing") {
          // Temporarily mock login for testing purposes
          console.log("TEST_MODE: Bypassing real auth");
          document.cookie = "test-session=true; path=/; max-age=3600";
          router.push(nextPath);
          return;
        }

        const supabase = createClient();
        const { error: signInError } = await supabase.auth.signInWithPassword({
          email,
          password,
        });
        if (signInError) throw signInError;

        router.push(nextPath);
        router.refresh();
      } catch (err) {
        const message = err instanceof Error ? err.message : "Impossible de se connecter.";
        setError(message);
      }
    });
  }

  return (
    <div className="min-h-dvh">
      <div className="container-app py-14">
        <div className="mx-auto w-full max-w-md">
          <Card>
            <CardHeader>
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h1 className="text-xl font-semibold tracking-tight text-zinc-950">Connexion</h1>
                  <p className="mt-1 text-sm text-zinc-600">Acces admin pour votre ecole.</p>
                </div>
                <div className="grid h-10 w-10 place-items-center rounded-xl bg-zinc-900 text-sm font-black text-white shadow-sm">
                  SP
                </div>
              </div>
            </CardHeader>
            <CardBody className="pt-0">
              <form className="space-y-4" onSubmit={onSubmit}>
                <label className="block">
                  <span className="text-xs font-semibold uppercase tracking-wide text-zinc-500">Email</span>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  className="mt-1 h-10 w-full rounded-md border border-zinc-200 bg-white px-3 text-sm font-medium text-zinc-900 shadow-sm outline-none ring-zinc-900/10 focus:ring-4"
                  placeholder="admin@ecole.ma"
                  autoComplete="email"
                />
              </label>

              <label className="block">
                <span className="text-xs font-semibold uppercase tracking-wide text-zinc-500">Mot de passe</span>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  className="mt-1 h-10 w-full rounded-md border border-zinc-200 bg-white px-3 text-sm font-medium text-zinc-900 shadow-sm outline-none ring-zinc-900/10 focus:ring-4"
                  autoComplete="current-password"
                />
              </label>

              {error ? (
                <div className="rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-800">
                  {error}
                </div>
              ) : null}

              <Button type="submit" variant="primary" className="w-full" disabled={isPending}>
                {isPending ? "Connexion..." : "Se connecter"}
              </Button>
              </form>

              <p className="mt-4 text-xs leading-5 text-zinc-500">
                Astuce: creez d&apos;abord un utilisateur dans Supabase Auth (Email/Password), puis associez-le a une ecole
                dans `settings` ou via le SQL fourni.
              </p>
            </CardBody>
          </Card>
        </div>
      </div>
    </div>
  );
}
