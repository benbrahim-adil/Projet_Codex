import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { requireSchool } from "@/lib/school";
import { deleteStudent, markStudentPaid, saveStudent, sendParentReminder } from "@/app/(app)/students/actions";
import { SubmitButton } from "@/components/form/SubmitButton";
import { ConfirmSubmitButton } from "@/components/form/ConfirmSubmitButton";
import { MonthPicker } from "@/components/MonthPicker";
import { normalizeMonth, monthStartDate } from "@/lib/month";
import { Card, CardBody, CardHeader, CardTitle } from "@/components/ui/Card";
import { Flash, type FlashMessage } from "@/components/ui/Flash";
import { formatDh } from "@/lib/format";

export const dynamic = "force-dynamic";

type StudentRow = {
  id: string;
  name: string;
  class: string;
  parent_phone: string | null;
  monthly_fee: number;
};

export default async function AddStudentPage(props: {
  searchParams: Promise<{ id?: string; error?: string; month?: string }>;
}) {
  const searchParams = await props.searchParams;
  const supabase = await createClient();
  const { schoolId } = await requireSchool(supabase);

  const id = typeof searchParams.id === "string" ? searchParams.id : undefined;
  const month = normalizeMonth(searchParams.month);
  const billingMonth = monthStartDate(month);
  const returnTo = `/students?month=${encodeURIComponent(month)}`;

  let student: StudentRow | null = null;
  if (id) {
    const { data, error } = await supabase
      .from("students")
      .select("id,name,class,parent_phone,monthly_fee")
      .eq("id", id)
      .eq("school_id", schoolId)
      .maybeSingle();
    if (error) throw error;
    student = (data ?? null) as StudentRow | null;
    if (!student) {
      redirect(`/students?month=${encodeURIComponent(month)}&error=student_not_found`);
    }
  }

  let paidAmount = 0;
  let fee = student?.monthly_fee ?? 0;
  let remindedAt: string | null = null;

  if (student) {
    const { data: payments, error: paymentsError } = await supabase
      .from("payments")
      .select("amount")
      .eq("student_id", student.id)
      .eq("billing_month", billingMonth);
    if (paymentsError) throw paymentsError;
    paidAmount = (payments ?? []).reduce((sum, p) => sum + ((p.amount as number | null) ?? 0), 0);
    fee = student.monthly_fee ?? 0;

    const { data: reminder, error: reminderError } = await supabase
      .from("reminders")
      .select("created_at")
      .eq("student_id", student.id)
      .eq("billing_month", billingMonth)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (reminderError) throw reminderError;
    remindedAt = (reminder?.created_at as string | undefined) ?? null;
  }

  const isEdit = Boolean(student);
  const errorCode = typeof searchParams.error === "string" ? searchParams.error : null;
  const flash: FlashMessage | null =
    errorCode === "missing"
      ? { type: "warning", title: "Nom et classe obligatoires" }
      : errorCode === "student_not_found"
        ? { type: "error", title: "Eleve introuvable" }
        : null;

  const remaining = Math.max(fee - paidAmount, 0);
  const overpaid = Math.max(paidAmount - fee, 0);
  const progressPct = fee > 0 ? Math.min(Math.round((paidAmount / fee) * 100), 100) : 0;
  const editReturn = `/students/add${id ? `?id=${encodeURIComponent(id)}&` : "?"}month=${encodeURIComponent(month)}`;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">{isEdit ? "Modifier eleve" : "Ajouter eleve"}</h1>
          <p className="mt-1 text-sm text-zinc-600">
            {isEdit ? "Mettre a jour les informations et le statut du mois." : "Formulaire simple pour votre ecole."}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <MonthPicker month={month} />
          <Link
            href={returnTo}
            className="inline-flex h-10 items-center justify-center rounded-md border border-zinc-200 bg-white px-4 text-sm font-semibold text-zinc-900 shadow-sm hover:bg-zinc-50"
          >
            Retour liste
          </Link>
        </div>
      </div>

      <Flash message={flash} />

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className={isEdit ? "lg:col-span-2" : "lg:col-span-3"}>
          <CardHeader>
            <CardTitle>Informations</CardTitle>
            <div className="text-xs text-zinc-500">Mois: {month}</div>
          </CardHeader>
          <CardBody className="pt-0">
            <form action={saveStudent} className="grid gap-3 sm:grid-cols-2">
              <input type="hidden" name="id" value={student?.id ?? ""} />
              <input type="hidden" name="month" value={month} />
              <input type="hidden" name="return_to" value={returnTo} />

              <label className="block sm:col-span-1">
                <span className="text-xs font-semibold uppercase tracking-wide text-zinc-500">Nom</span>
                <input
                  name="name"
                  required
                  defaultValue={student?.name ?? ""}
                  className="mt-1 h-10 w-full rounded-md border border-zinc-200 bg-white px-3 text-sm font-medium text-zinc-900 shadow-sm outline-none ring-zinc-900/10 focus:ring-4"
                  placeholder="Ahmed"
                />
              </label>

              <label className="block sm:col-span-1">
                <span className="text-xs font-semibold uppercase tracking-wide text-zinc-500">Classe</span>
                <input
                  name="class"
                  required
                  defaultValue={student?.class ?? ""}
                  className="mt-1 h-10 w-full rounded-md border border-zinc-200 bg-white px-3 text-sm font-medium text-zinc-900 shadow-sm outline-none ring-zinc-900/10 focus:ring-4"
                  placeholder="CE2"
                />
              </label>

              <label className="block sm:col-span-1">
                <span className="text-xs font-semibold uppercase tracking-wide text-zinc-500">Telephone parent</span>
                <input
                  name="parent_phone"
                  defaultValue={student?.parent_phone ?? ""}
                  className="mt-1 h-10 w-full rounded-md border border-zinc-200 bg-white px-3 text-sm font-medium text-zinc-900 shadow-sm outline-none ring-zinc-900/10 focus:ring-4"
                  placeholder="+2126..."
                />
              </label>

              <label className="block sm:col-span-1">
                <span className="text-xs font-semibold uppercase tracking-wide text-zinc-500">Frais mensuels (DH)</span>
                <input
                  name="monthly_fee"
                  type="number"
                  min={0}
                  defaultValue={student?.monthly_fee ?? 0}
                  className="mt-1 h-10 w-full rounded-md border border-zinc-200 bg-white px-3 text-sm font-medium text-zinc-900 shadow-sm outline-none ring-zinc-900/10 focus:ring-4"
                />
              </label>

              <div className="sm:col-span-2 flex flex-wrap gap-2 pt-2">
                <SubmitButton variant="primary" pendingText="Enregistrement...">
                  {isEdit ? "Enregistrer" : "Ajouter"}
                </SubmitButton>
                <Link
                  href={returnTo}
                  className="inline-flex h-10 items-center justify-center rounded-md border border-zinc-200 bg-white px-4 text-sm font-semibold text-zinc-900 shadow-sm hover:bg-zinc-50"
                >
                  Annuler
                </Link>
              </div>
            </form>
          </CardBody>
        </Card>

        {isEdit ? (
          <Card>
            <CardHeader>
              <CardTitle>Statut du mois</CardTitle>
              <div className="text-xs text-zinc-500">Mois: {month}</div>
            </CardHeader>
            <CardBody className="pt-0 space-y-3">
              <div className="rounded-xl border border-zinc-200 bg-white p-3">
                <div className="text-xs font-semibold uppercase tracking-wide text-zinc-500">Paiement</div>
                <div className="mt-2">
                  <span
                    className={
                      paidAmount >= fee
                        ? "inline-flex rounded-full bg-emerald-50 px-2 py-1 text-xs font-semibold text-emerald-700"
                        : "inline-flex rounded-full bg-amber-50 px-2 py-1 text-xs font-semibold text-amber-800"
                    }
                  >
                    {paidAmount >= fee ? "Paye" : "En retard"}
                  </span>
                </div>
                <div className="mt-2 text-sm text-zinc-700">
                  Recu: <span className="font-semibold text-zinc-900">{formatDh(paidAmount)}</span>{" "}
                  <span className="text-zinc-400">/</span> {formatDh(fee)}
                </div>
                <div className="mt-3">
                  <div className="h-2 w-full rounded-full bg-slate-100">
                    <div
                      className="h-2 rounded-full bg-emerald-500"
                      style={{ width: `${progressPct}%` }}
                    />
                  </div>
                  <div className="mt-1 text-xs text-zinc-500">{progressPct}% recu</div>
                </div>
                {remaining > 0 ? (
                  <div className="mt-1 text-sm text-zinc-700">
                    Reste: <span className="font-semibold text-zinc-900">{formatDh(remaining)}</span>
                  </div>
                ) : null}
                {overpaid > 0 ? (
                  <div className="mt-1 text-sm text-emerald-700">
                    Avance: <span className="font-semibold text-emerald-900">{formatDh(overpaid)}</span>
                  </div>
                ) : null}
                {remindedAt ? (
                  <div className="mt-2 text-xs text-zinc-500">
                    Dernier rappel: <span className="font-semibold text-zinc-700">{remindedAt.slice(0, 10)}</span>
                  </div>
                ) : (
                  <div className="mt-2 text-xs text-zinc-500">Aucun rappel envoye pour ce mois.</div>
                )}
              </div>

              <div className="grid gap-2">
                <form action={markStudentPaid}>
                  <input type="hidden" name="student_id" value={student?.id ?? ""} />
                  <select name="method" className="mb-2 h-10 w-full rounded-md border border-zinc-200 bg-white px-3 text-sm font-medium text-zinc-900 shadow-sm outline-none ring-zinc-900/10 focus:ring-4">
                    <option value="cash">Especes</option>
                    <option value="transfer">Virement</option>
                    <option value="check">Cheque</option>
                    <option value="card">Carte bancaire</option>
                  </select>
                  <input type="hidden" name="month" value={month} />
                  <input type="hidden" name="return_to" value={editReturn} />
                  <SubmitButton
                    variant="success"
                    className="w-full"
                    pendingText="..."
                    disabled={remaining <= 0}
                    title={remaining <= 0 ? "Deja paye pour ce mois" : `Reste a payer: ${formatDh(remaining)}`}
                  >
                    Marquer paye
                  </SubmitButton>
                </form>

                <form action={sendParentReminder}>
                  <input type="hidden" name="student_id" value={student?.id ?? ""} />
                  <input type="hidden" name="month" value={month} />
                  <input type="hidden" name="return_to" value={editReturn} />
                  <SubmitButton
                    variant="warning"
                    className="w-full"
                    pendingText="..."
                    disabled={paidAmount >= fee || Boolean(remindedAt)}
                    title={
                      paidAmount >= fee
                        ? "Deja a jour"
                        : remindedAt
                          ? "Rappel deja envoye pour ce mois"
                          : "Envoyer un rappel au parent"
                    }
                  >
                    {remindedAt ? "Rappel envoye" : "Envoyer rappel"}
                  </SubmitButton>
                </form>

                <Link
                  href={`/payments?month=${encodeURIComponent(month)}`}
                  className="inline-flex h-10 items-center justify-center rounded-md border border-zinc-200 bg-white px-4 text-sm font-semibold text-zinc-900 shadow-sm hover:bg-zinc-50"
                >
                  Voir paiements
                </Link>

                <form action={deleteStudent}>
                  <input type="hidden" name="student_id" value={student?.id ?? ""} />
                  <input type="hidden" name="return_to" value={returnTo} />
                  <ConfirmSubmitButton
                    variant="danger"
                    className="w-full"
                    pendingText="..."
                    confirmText={`Supprimer ${student?.name ?? "cet eleve"} ? Cette action est irreversible.`}
                  >
                    Supprimer eleve
                  </ConfirmSubmitButton>
                </form>
              </div>
            </CardBody>
          </Card>
        ) : null}
      </div>
    </div>
  );
}
