import { createClient } from "@/lib/supabase/server";
import { getSchoolOptional, requireUser } from "@/lib/school";
import { SignOutButton } from "@/components/SignOutButton";
import { AppNav } from "@/components/AppNav";

export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient();
  const user = await requireUser(supabase);
  const school = await getSchoolOptional(supabase);

  return (
    <div className="min-h-dvh bg-zinc-50">
      <header className="sticky top-0 z-50 border-b border-slate-200/80 bg-white/70 backdrop-blur">
        <div className="container-app py-4">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="grid h-10 w-10 place-items-center rounded-2xl bg-gradient-to-br from-teal-700 to-emerald-600 text-sm font-black text-white shadow-[0_10px_25px_-16px_rgba(13,148,136,0.8)]">
                  SP
                </div>
                <div className="leading-tight">
                  <div className="text-sm font-semibold tracking-tight text-slate-950">SchoolPay</div>
                  <div className="text-xs text-slate-500">{school.schoolName ?? "Votre ecole"}</div>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <div className="hidden sm:block text-right">
                  <div className="text-xs text-slate-500">Connecte</div>
                  <div className="text-sm font-medium text-slate-950">{user.email}</div>
                </div>
                <SignOutButton />
              </div>
            </div>

            <div className="lg:w-[540px]">
              <AppNav />
            </div>
          </div>
        </div>
      </header>

      <main className="container-app py-8 pb-14">{children}</main>
    </div>
  );
}
