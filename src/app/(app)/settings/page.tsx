import { createClient } from "@/lib/supabase/server";
import { getSchoolOptional, requireUser } from "@/lib/school";
import { createSchool, updateSchool } from "@/app/(app)/settings/actions";
import { SubmitButton } from "@/components/form/SubmitButton";
import { Card, CardBody, CardHeader, CardTitle } from "@/components/ui/Card";
import { Flash, type FlashMessage } from "@/components/ui/Flash";

export const dynamic = "force-dynamic";

export default async function SettingsPage(props: {
  searchParams: Promise<{ setup?: string; toast?: string; error?: string }>;
}) {
  const searchParams = await props.searchParams;
  const supabase = await createClient();
  const user = await requireUser(supabase);
  const school = await getSchoolOptional(supabase);

  const showSetup = searchParams.setup === "1";
  const toast = typeof searchParams.toast === "string" ? searchParams.toast : null;
  const error = typeof searchParams.error === "string" ? searchParams.error : null;

  const flash: FlashMessage | null =
    toast === "school_updated"
      ? { type: "success", title: "Ecole mise a jour" }
      : error === "missing"
        ? { type: "warning", title: "Nom obligatoire", description: "Le nom de l'ecole est requis." }
        : error === "update_failed"
          ? { type: "error", title: "Mise a jour impossible", description: "Verifiez vos droits (owner) puis reessayez." }
          : null;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Reglages</h1>
        <p className="mt-1 text-sm text-zinc-600">Configuration de votre ecole et des rappels.</p>
      </div>

      <Flash message={flash} />

      <Card>
        <CardHeader>
          <CardTitle>Compte</CardTitle>
        </CardHeader>
        <CardBody className="pt-0">
          <div className="text-sm text-zinc-700">
            <span className="text-zinc-500">Email:</span>{" "}
            <span className="font-semibold text-zinc-950">{user.email}</span>
          </div>
        </CardBody>
      </Card>

      {school.schoolId ? (
        <div className="grid gap-4 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>Ecole</CardTitle>
              <div className="text-xs text-zinc-500">Multi-tenant via `school_id` + RLS</div>
            </CardHeader>
            <CardBody className="pt-0">
              <form action={updateSchool} className="grid gap-3 sm:grid-cols-2">
                <label className="block sm:col-span-1">
                  <span className="text-xs font-semibold uppercase tracking-wide text-zinc-500">Nom</span>
                  <input
                    name="name"
                    required
                    defaultValue={school.schoolName ?? ""}
                    className="mt-1 h-10 w-full rounded-md border border-zinc-200 bg-white px-3 text-sm font-medium text-zinc-900 shadow-sm outline-none ring-zinc-900/10 focus:ring-4"
                    placeholder="Ecole Privee Atlas"
                  />
                </label>

                <label className="block sm:col-span-1">
                  <span className="text-xs font-semibold uppercase tracking-wide text-zinc-500">Email (optionnel)</span>
                  <input
                    name="email"
                    type="email"
                    defaultValue={school.schoolEmail ?? ""}
                    className="mt-1 h-10 w-full rounded-md border border-zinc-200 bg-white px-3 text-sm font-medium text-zinc-900 shadow-sm outline-none ring-zinc-900/10 focus:ring-4"
                    placeholder="contact@ecole.ma"
                  />
                </label>

                <div className="sm:col-span-2 flex flex-wrap gap-2 pt-2">
                  <SubmitButton variant="primary" pendingText="Mise a jour...">
                    Enregistrer
                  </SubmitButton>
                </div>
              </form>
            </CardBody>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Rappels parents (SMS/WhatsApp)</CardTitle>
              <div className="text-xs text-zinc-500">Twilio (optionnel)</div>
            </CardHeader>
            <CardBody className="pt-0">
              <p className="text-sm text-zinc-600">
                Le bouton Envoyer rappel utilise Twilio si les variables d&apos;environnement sont presentes. Sinon, le
                message est logge en console (mode mock).
              </p>
              <div className="mt-3 rounded-xl border border-zinc-200 bg-zinc-50 p-4 text-xs text-zinc-700">
                <div className="font-semibold text-zinc-900">Variables a definir:</div>
                <div className="mt-2 space-y-1 font-mono">
                  <div>TWILIO_ACCOUNT_SID</div>
                  <div>TWILIO_AUTH_TOKEN</div>
                  <div>TWILIO_FROM_NUMBER</div>
                </div>
              </div>
            </CardBody>
          </Card>
        </div>
      ) : (
        <Card>
          <CardHeader>
            <CardTitle>Associer une ecole</CardTitle>
          </CardHeader>
          <CardBody className="pt-0">
            <p className="text-sm text-zinc-600">
              {showSetup ? (
                <span className="font-semibold text-zinc-950">Votre compte n&apos;est pas encore associe a une ecole.</span>
              ) : (
                "Creez votre ecole pour commencer."
              )}
            </p>

            <form action={createSchool} className="mt-4 grid gap-3 sm:grid-cols-2">
              <label className="block sm:col-span-1">
                <span className="text-xs font-semibold uppercase tracking-wide text-zinc-500">Nom ecole</span>
                <input
                  name="name"
                  required
                  className="mt-1 h-10 w-full rounded-md border border-zinc-200 bg-white px-3 text-sm font-medium text-zinc-900 shadow-sm outline-none ring-zinc-900/10 focus:ring-4"
                  placeholder="Ecole Privee Atlas"
                />
              </label>

              <label className="block sm:col-span-1">
                <span className="text-xs font-semibold uppercase tracking-wide text-zinc-500">Email (optionnel)</span>
                <input
                  name="email"
                  type="email"
                  className="mt-1 h-10 w-full rounded-md border border-zinc-200 bg-white px-3 text-sm font-medium text-zinc-900 shadow-sm outline-none ring-zinc-900/10 focus:ring-4"
                  placeholder="contact@ecole.ma"
                />
              </label>

              <div className="sm:col-span-2 flex flex-wrap gap-2 pt-2">
                <SubmitButton variant="primary" pendingText="Creation...">
                  Creer mon ecole
                </SubmitButton>
              </div>
            </form>

            <p className="mt-4 text-xs leading-5 text-zinc-500">
              Alternative: vous pouvez creer l&apos;ecole et le lien `school_users` directement dans Supabase en executant
              le SQL fourni.
            </p>
          </CardBody>
        </Card>
      )}
    </div>
  );
}
