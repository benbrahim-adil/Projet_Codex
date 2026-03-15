import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { formatDh } from "@/lib/format";
import { requireSchool } from "@/lib/school";
import { monthStartDate, normalizeMonth } from "@/lib/month";
import { MonthPicker } from "@/components/MonthPicker";
import { Flash, type FlashMessage } from "@/components/ui/Flash";
import { Card, CardBody, CardHeader, CardTitle } from "@/components/ui/Card";
import { SubmitButton } from "@/components/form/SubmitButton";
import { ConfirmSubmitButton } from "@/components/form/ConfirmSubmitButton";
import { deleteStudent, markStudentPaid, sendParentReminder } from "@/app/(app)/students/actions";
import { MonthLink } from "@/components/MonthLink";
import { ExportButton } from "@/components/ExportButton";
import { StudentsFilters } from "@/components/StudentsFilters";

export const dynamic = "force-dynamic";

type StudentRow = {
  id: string;
  name: string;
  class: string;
  parent_phone: string | null;
  monthly_fee: number;
};

type PaymentRow = {
  student_id: string;
  amount: number | null;
};

type ReminderRow = {
  student_id: string;
  created_at: string;
};

function StatCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm">
      <div className="text-xs font-semibold uppercase tracking-wide text-zinc-500">{label}</div>
      <div className="mt-2 text-2xl font-semibold tracking-tight text-zinc-950">{value}</div>
    </div>
  );
}

function StatusPill({ paid }: { paid: boolean }) {
  return (
    <span
      className={
        paid
          ? "inline-flex rounded-full bg-emerald-50 px-2 py-1 text-xs font-semibold text-emerald-700"
          : "inline-flex rounded-full bg-amber-50 px-2 py-1 text-xs font-semibold text-amber-800"
      }
    >
      {paid ? "Paye" : "En retard"}
    </span>
  );
}

export default async function StudentsPage(props: {
  searchParams: Promise<{ month?: string; q?: string; status?: string; class?: string; toast?: string; error?: string }>;
}) {
  const searchParams = await props.searchParams;
  const supabase = await createClient();
  const { schoolId } = await requireSchool(supabase);

  const month = normalizeMonth(searchParams.month);
  const billingMonth = monthStartDate(month);

  const q = typeof searchParams.q === "string" ? searchParams.q.trim() : "";
  const statusFilter = typeof searchParams.status === "string" ? searchParams.status : "";
  const classFilter = typeof searchParams.class === "string" ? searchParams.class : "";

  const toast = typeof searchParams.toast === "string" ? searchParams.toast : null;
  const error = typeof searchParams.error === "string" ? searchParams.error : null;

  const flash: FlashMessage | null =
    toast === "student_saved"
      ? { type: "success", title: "Eleve enregistre" }
    : toast === "student_deleted"
        ? { type: "success", title: "Eleve supprime" }
      : toast === "payment_recorded"
          ? { type: "success", title: "Paiement enregistre" }
        : toast === "reminder_sent"
            ? { type: "success", title: "Rappel envoye au parent" }
          : toast === "reminder_already_sent"
              ? { type: "info", title: "Rappel deja envoye", description: "Un rappel a deja ete envoye pour ce mois." }
            : toast === "already_paid"
              ? { type: "info", title: "Deja paye", description: "Cet eleve est deja a jour pour ce mois." }
                : error === "phone_missing"
                  ? { type: "warning", title: "Numero parent manquant", description: "Ajoutez un telephone parent pour envoyer un rappel." }
                  : error === "student_not_found"
                    ? { type: "error", title: "Eleve introuvable", description: "Cet eleve n'existe plus ou n'est pas accessible." }
                  : error === "reminder_failed"
                    ? { type: "error", title: "Echec envoi rappel", description: "Verifiez la configuration (Twilio) puis reessayez." }
                    : null;

  const { data, error: studentsError } = await supabase
    .from("students")
    .select("id,name,class,parent_phone,monthly_fee")
    .eq("school_id", schoolId)
    .order("created_at", { ascending: false });

  if (studentsError) throw studentsError;
  const students = (data ?? []) as StudentRow[];
  const studentIds = students.map((s) => s.id);

  let payments: PaymentRow[] = [];
  if (studentIds.length > 0) {
    const { data: paymentData, error: paymentError } = await supabase
      .from("payments")
      .select("student_id,amount")
      .in("student_id", studentIds)
      .eq("billing_month", billingMonth);
    if (paymentError) throw paymentError;
    payments = (paymentData ?? []) as PaymentRow[];
  }

  const paidByStudent = new Map<string, number>();
  for (const p of payments) {
    const prev = paidByStudent.get(p.student_id) ?? 0;
    paidByStudent.set(p.student_id, prev + (p.amount ?? 0));
  }

  let reminders: ReminderRow[] = [];
  if (studentIds.length > 0) {
    const { data: reminderData, error: reminderError } = await supabase
      .from("reminders")
      .select("student_id,created_at")
      .in("student_id", studentIds)
      .eq("billing_month", billingMonth);
    if (reminderError) throw reminderError;
    reminders = (reminderData ?? []) as ReminderRow[];
  }

  const remindedAtByStudent = new Map<string, string>();
  for (const r of reminders) {
    if (!remindedAtByStudent.has(r.student_id)) remindedAtByStudent.set(r.student_id, r.created_at);
  }

  const classOptions = Array.from(new Set(students.map((s) => s.class))).sort((a, b) => a.localeCompare(b));

  const rows = students
    .map((s) => {
      const paidAmount = paidByStudent.get(s.id) ?? 0;
      const fee = s.monthly_fee ?? 0;
      const paid = paidAmount >= fee;
      const remaining = Math.max(fee - paidAmount, 0);
      const overpaid = Math.max(paidAmount - fee, 0);
      const progressPct = fee > 0 ? Math.min(Math.round((paidAmount / fee) * 100), 100) : 0;
      const remindedAt = remindedAtByStudent.get(s.id) ?? null;
      const remindedThisMonth = Boolean(remindedAt);
      return { ...s, paidAmount, paid, remaining, overpaid, progressPct, remindedAt, remindedThisMonth };
    })
    .filter((s) => {
      if (q) {
        const needle = q.toLowerCase();
        if (!s.name.toLowerCase().includes(needle) && !s.class.toLowerCase().includes(needle)) return false;
      }
      if (classFilter && s.class !== classFilter) return false;
      if (statusFilter === "paid" && !s.paid) return false;
      if (statusFilter === "late" && s.paid) return false;
      return true;
    });

  const totals = {
    totalStudents: students.length,
    paidStudents: students.filter((s) => (paidByStudent.get(s.id) ?? 0) >= (s.monthly_fee ?? 0)).length,
    lateStudents: 0,
    totalExpected: students.reduce((sum, s) => sum + (s.monthly_fee ?? 0), 0),
    totalReceived: payments.reduce((sum, p) => sum + (p.amount ?? 0), 0),
  };
  totals.lateStudents = totals.totalStudents - totals.paidStudents;

  const sp = new URLSearchParams();
  sp.set("month", month);
  if (q) sp.set("q", q);
  if (statusFilter) sp.set("status", statusFilter);
  if (classFilter) sp.set("class", classFilter);
  const returnTo = `/students?${sp.toString()}`;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-zinc-950">Eleves</h1>
          <p className="mt-1 text-sm text-zinc-600">Liste, paiements et rappels pour le mois selectionne.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <MonthPicker month={month} />
          <MonthLink
            href="/students/add"
            className="inline-flex h-10 items-center justify-center rounded-md bg-zinc-900 px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-zinc-800"
          >
            Ajouter eleve
          </MonthLink>
          <ExportButton href={`/api/export/students?month=${encodeURIComponent(month)}`} className="border-zinc-200 bg-white text-zinc-900 shadow-sm">
            Exporter CSV
          </ExportButton>
          <MonthLink
            href="/reminders"
            className="inline-flex h-10 items-center justify-center rounded-md border border-zinc-200 bg-white px-4 text-sm font-semibold text-zinc-900 shadow-sm hover:bg-zinc-50"
          >
            Rappels
          </MonthLink>
        </div>
      </div>

      <Flash message={flash} />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <StatCard label="Total eleves" value={`${totals.totalStudents}`} />
        <StatCard label="Paye" value={`${totals.paidStudents}`} />
        <StatCard label="En retard" value={`${totals.lateStudents}`} />
        <StatCard label="Total attendu" value={formatDh(totals.totalExpected)} />
        <StatCard label="Total recu" value={formatDh(totals.totalReceived)} />
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Filtres</CardTitle>
          <Link
            href={`/students?month=${encodeURIComponent(month)}`}
            className="text-sm font-semibold text-zinc-900 underline-offset-4 hover:underline"
          >
            Reinitialiser
          </Link>
        </CardHeader>
        <CardBody className="pt-0">
          <StudentsFilters
            month={month}
            q={q}
            status={statusFilter}
            className={classFilter}
            classOptions={classOptions}
            rowsCount={rows.length}
            totalStudents={totals.totalStudents}
          />
        </CardBody>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Liste</CardTitle>
          <Link
            href={`/payments?month=${encodeURIComponent(month)}`}
            className="text-sm font-semibold text-zinc-900 underline-offset-4 hover:underline"
          >
            Voir paiements
          </Link>
        </CardHeader>
        <CardBody className="pt-0">
          <div className="scrollbar-thin overflow-x-auto">
            <table className="min-w-full text-sm">
              <thead>
                <tr className="text-left text-xs font-semibold uppercase tracking-wide text-zinc-500">
                  <th className="px-4 py-3">Nom</th>
                  <th className="px-4 py-3">Classe</th>
                  <th className="px-4 py-3">Parent</th>
                  <th className="px-4 py-3">Frais</th>
                  <th className="px-4 py-3">Statut</th>
                  <th className="px-4 py-3">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {rows.map((s) => (
                  <tr key={s.id} className="align-top hover:bg-zinc-50">
                    <td className="px-4 py-4 font-semibold text-zinc-950">{s.name}</td>
                    <td className="px-4 py-4 text-zinc-700">{s.class}</td>
                    <td className="px-4 py-4 text-zinc-700">{s.parent_phone ?? "-"}</td>
                    <td className="px-4 py-4 text-zinc-700">{formatDh(s.monthly_fee ?? 0)}</td>
                    <td className="px-4 py-4">
                      <div className="flex flex-col gap-1">
                        <div>
                          <StatusPill paid={s.paid} />
                        </div>
                        <div className="text-xs text-zinc-500">
                          Recu: <span className="font-semibold text-zinc-700">{formatDh(s.paidAmount)}</span>{" "}
                          <span className="text-zinc-400">/</span> {formatDh(s.monthly_fee ?? 0)}
                        </div>
                        {s.overpaid > 0 ? (
                          <div className="text-xs text-emerald-700">
                            Avance: <span className="font-semibold">{formatDh(s.overpaid)}</span>
                          </div>
                        ) : null}
                        <div className="mt-2">
                          <div className="h-2 w-full rounded-full bg-slate-100">
                            <div
                              className="h-2 rounded-full bg-emerald-500"
                              style={{ width: `${s.progressPct}%` }}
                            />
                          </div>
                          <div className="mt-1 text-[11px] text-zinc-500">{s.progressPct}% recu</div>
                        </div>
                        {s.remindedThisMonth ? (
                          <div className="text-xs text-zinc-500">
                            Rappel:{" "}
                            <span className="font-semibold text-zinc-700">
                              {(s.remindedAt ?? "").slice(0, 10)}
                            </span>
                          </div>
                        ) : null}
                      </div>
                    </td>
                    <td className="px-4 py-4">
                      <div className="flex flex-wrap gap-2">
                        <Link
                          href={`/students/add?id=${encodeURIComponent(s.id)}&month=${encodeURIComponent(month)}`}
                          className="inline-flex h-9 items-center justify-center rounded-md border border-zinc-200 bg-white px-3 text-sm font-semibold text-zinc-900 shadow-sm hover:bg-zinc-50"
                        >
                          Modifier
                        </Link>

                        <form action={markStudentPaid} className="flex gap-2">
                          <input type="hidden" name="student_id" value={s.id} />
                          <select name="method" className="h-9 w-[100px] rounded-md border border-zinc-200 bg-white px-2 text-xs font-medium text-zinc-900 shadow-sm outline-none ring-zinc-900/10 focus:ring-4">
                            <option value="cash">Especes</option>
                            <option value="transfer">Virement</option>
                            <option value="check">Cheque</option>
                            <option value="card">Carte</option>
                          </select>
                          <input type="hidden" name="month" value={month} />
                          <input type="hidden" name="return_to" value={returnTo} />
                          <SubmitButton
                            variant="success"
                            size="sm"
                            pendingText="..."
                            disabled={s.remaining <= 0}
                            title={s.remaining <= 0 ? "Deja paye pour ce mois" : `Reste a payer: ${formatDh(s.remaining)}`}
                          >
                            Marquer paye
                          </SubmitButton>
                        </form>

                        <form action={sendParentReminder}>
                          <input type="hidden" name="student_id" value={s.id} />
                          <input type="hidden" name="month" value={month} />
                          <input type="hidden" name="return_to" value={returnTo} />
                          <SubmitButton
                            variant="warning"
                            size="sm"
                            pendingText="..."
                            disabled={s.paid || s.remindedThisMonth}
                            title={
                              s.paid
                                ? "Deja a jour"
                                : s.remindedThisMonth
                                  ? "Rappel deja envoye pour ce mois"
                                  : "Envoyer un rappel au parent"
                            }
                          >
                            {s.remindedThisMonth ? "Rappel envoye" : "Envoyer rappel"}
                          </SubmitButton>
                        </form>

                        <form action={deleteStudent}>
                          <input type="hidden" name="student_id" value={s.id} />
                          <input type="hidden" name="return_to" value={returnTo} />
                          <ConfirmSubmitButton
                            variant="danger"
                            size="sm"
                            pendingText="..."
                            confirmText={`Supprimer ${s.name} ? Cette action est irreversible.`}
                          >
                            Supprimer
                          </ConfirmSubmitButton>
                        </form>
                      </div>
                    </td>
                  </tr>
                ))}
                {rows.length === 0 ? (
                  <tr>
                    <td className="px-4 py-10 text-sm text-zinc-500" colSpan={6}>
                      Aucun eleve pour ces filtres. Essayez de reinitialiser.
                    </td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          </div>
        </CardBody>
      </Card>
    </div>
  );
}
