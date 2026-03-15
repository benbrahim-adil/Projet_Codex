import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { requireSchool } from "@/lib/school";
import { formatDh } from "@/lib/format";
import { monthStartDate, normalizeMonth } from "@/lib/month";
import { MonthPicker } from "@/components/MonthPicker";
import { Card, CardBody, CardHeader, CardTitle } from "@/components/ui/Card";
import { Flash, type FlashMessage } from "@/components/ui/Flash";
import { SubmitButton } from "@/components/form/SubmitButton";
import { sendParentReminder } from "@/app/(app)/students/actions";
import { ExportButton } from "@/components/ExportButton";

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
  id: string;
  student_id: string;
  created_at: string;
  channel: string;
  message: string;
  student:
    | { name: string; class: string; parent_phone: string | null }
    | { name: string; class: string; parent_phone: string | null }[]
    | null;
};

function toStudent(reminder: ReminderRow) {
  if (!reminder.student) return null;
  return Array.isArray(reminder.student) ? reminder.student[0] : reminder.student;
}

function SummaryCard({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="rounded-2xl border border-slate-200/80 bg-white/85 p-4 shadow-sm backdrop-blur">
      <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</div>
      <div className="mt-2 text-xl font-semibold text-slate-950">{value}</div>
      {hint ? <div className="mt-1 text-xs text-slate-500">{hint}</div> : null}
    </div>
  );
}

export default async function RemindersPage(props: {
  searchParams: Promise<{ month?: string; q?: string; class?: string; toast?: string; error?: string }>;
}) {
  const searchParams = await props.searchParams;
  const supabase = await createClient();
  const { schoolId } = await requireSchool(supabase);

  const month = normalizeMonth(searchParams.month);
  const billingMonth = monthStartDate(month);

  const q = typeof searchParams.q === "string" ? searchParams.q.trim() : "";
  const classFilter = typeof searchParams.class === "string" ? searchParams.class : "";

  const toast = typeof searchParams.toast === "string" ? searchParams.toast : null;
  const error = typeof searchParams.error === "string" ? searchParams.error : null;

  const flash: FlashMessage | null =
    toast === "reminder_sent"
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

  const { data: studentsData, error: studentsError } = await supabase
    .from("students")
    .select("id,name,class,parent_phone,monthly_fee")
    .eq("school_id", schoolId)
    .order("name", { ascending: true });
  if (studentsError) throw studentsError;
  const students = (studentsData ?? []) as StudentRow[];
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

  const { data: remindersData, error: remindersError } = await supabase
    .from("reminders")
    .select("id,student_id,created_at,channel,message, student:students(name,class,parent_phone)")
    .eq("billing_month", billingMonth)
    .order("created_at", { ascending: false });
  if (remindersError) throw remindersError;
  const reminders = (remindersData ?? []) as ReminderRow[];

  const paidByStudent = new Map<string, number>();
  for (const p of payments) {
    const prev = paidByStudent.get(p.student_id) ?? 0;
    paidByStudent.set(p.student_id, prev + (p.amount ?? 0));
  }

  const remindedAtByStudent = new Map<string, string>();
  for (const r of reminders) {
    if (!remindedAtByStudent.has(r.student_id)) remindedAtByStudent.set(r.student_id, r.created_at);
  }

  const classOptions = Array.from(new Set(students.map((s) => s.class))).sort((a, b) => a.localeCompare(b));

  const needle = q.toLowerCase();
  const matchesStudent = (s: StudentRow) => {
    if (classFilter && s.class !== classFilter) return false;
    if (!needle) return true;
    const hay = `${s.name} ${s.class} ${s.parent_phone ?? ""}`.toLowerCase();
    return hay.includes(needle);
  };

  const lateRows = students
    .map((s) => {
      const paidAmount = paidByStudent.get(s.id) ?? 0;
      const fee = s.monthly_fee ?? 0;
      const remaining = Math.max(fee - paidAmount, 0);
      const remindedAt = remindedAtByStudent.get(s.id) ?? null;
      const paid = paidAmount >= fee;
      return { ...s, paidAmount, remaining, remindedAt, paid };
    })
    .filter((s) => !s.paid);

  const lateNeedsReminder = lateRows.filter((s) => !s.remindedAt);
  const filteredLateNeedsReminder = lateNeedsReminder.filter(matchesStudent);

  const filteredReminders = reminders.filter((r) => {
    const student = toStudent(r);
    if (classFilter && student?.class !== classFilter) return false;
    if (!needle) return true;
    const hay = `${student?.name ?? ""} ${student?.class ?? ""} ${student?.parent_phone ?? ""} ${r.message ?? ""}`.toLowerCase();
    return hay.includes(needle);
  });

  const remindedLateCount = lateRows.filter((s) => Boolean(s.remindedAt)).length;
  const reminderCoveragePct =
    lateRows.length > 0 ? Math.min(Math.round((remindedLateCount / lateRows.length) * 100), 100) : 0;

  const returnTo = `/reminders?month=${encodeURIComponent(month)}`;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-zinc-950">Rappels parents</h1>
          <p className="mt-1 text-sm text-zinc-600">Suivi des relances pour le mois selectionne.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <MonthPicker month={month} />
          <ExportButton href={`/api/export/reminders?month=${encodeURIComponent(month)}`}>
            Exporter CSV
          </ExportButton>
          <Link
            href={`/students?month=${encodeURIComponent(month)}`}
            className="inline-flex h-10 items-center justify-center rounded-md border border-slate-200/80 bg-white/85 px-4 text-sm font-semibold text-slate-900 shadow-sm backdrop-blur hover:bg-white"
          >
            Voir eleves
          </Link>
        </div>
      </div>

      <Flash message={flash} />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <SummaryCard label="Rappels envoyes" value={`${reminders.length}`} hint={`Mois: ${month}`} />
        <SummaryCard label="Parents a relancer" value={`${lateNeedsReminder.length}`} />
        <SummaryCard label="Couverture" value={`${reminderCoveragePct}%`} />
        <SummaryCard
          label="Dernier rappel"
          value={reminders[0]?.created_at ? reminders[0].created_at.slice(0, 10) : "-"}
        />
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Filtres</CardTitle>
          <Link
            href={`/reminders?month=${encodeURIComponent(month)}`}
            className="text-sm font-semibold text-zinc-900 underline-offset-4 hover:underline"
          >
            Reinitialiser
          </Link>
        </CardHeader>
        <CardBody className="pt-0">
          <form method="GET" className="grid gap-3 sm:grid-cols-4">
            <input type="hidden" name="month" value={month} />

            <label className="block sm:col-span-2">
              <span className="text-xs font-semibold uppercase tracking-wide text-zinc-500">Recherche</span>
              <input
                name="q"
                defaultValue={q}
                className="mt-1 h-10 w-full rounded-md border border-zinc-200 bg-white px-3 text-sm font-medium text-zinc-900 shadow-sm outline-none ring-zinc-900/10 focus:ring-4"
                placeholder="Nom, classe, telephone..."
              />
            </label>

            <label className="block sm:col-span-1">
              <span className="text-xs font-semibold uppercase tracking-wide text-zinc-500">Classe</span>
              <select
                name="class"
                defaultValue={classFilter}
                className="mt-1 h-10 w-full rounded-md border border-zinc-200 bg-white px-3 text-sm font-medium text-zinc-900 shadow-sm outline-none ring-zinc-900/10 focus:ring-4"
              >
                <option value="">Toutes</option>
                {classOptions.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </label>

            <div className="sm:col-span-1 flex items-end">
              <button
                type="submit"
                className="inline-flex h-10 w-full items-center justify-center rounded-md border border-zinc-200 bg-white px-3 text-sm font-semibold text-zinc-900 shadow-sm hover:bg-zinc-50"
              >
                Appliquer
              </button>
            </div>
          </form>
        </CardBody>
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>A relancer</CardTitle>
            <div className="text-xs text-zinc-500">Retards sans rappel envoye</div>
          </CardHeader>
          <CardBody className="pt-0 space-y-3">
            {filteredLateNeedsReminder.map((s) => (
              <div key={s.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-zinc-100 bg-white px-3 py-2">
                <div>
                  <div className="font-semibold text-zinc-950">{s.name}</div>
                  <div className="text-xs text-zinc-500">
                    {s.class} - Reste {formatDh(s.remaining)} - {s.parent_phone ?? "Numero manquant"}
                  </div>
                </div>
                <form action={sendParentReminder}>
                  <input type="hidden" name="student_id" value={s.id} />
                  <input type="hidden" name="month" value={month} />
                  <input type="hidden" name="return_to" value={returnTo} />
                  <SubmitButton
                    variant="warning"
                    size="sm"
                    pendingText="..."
                    disabled={!s.parent_phone}
                    title={s.parent_phone ? "Envoyer un rappel" : "Numero parent manquant"}
                  >
                    Envoyer rappel
                  </SubmitButton>
                </form>
              </div>
            ))}
            {filteredLateNeedsReminder.length === 0 ? (
              <div className="rounded-lg border border-dashed border-zinc-200 px-3 py-4 text-xs text-zinc-500">
                Aucun parent a relancer pour ces filtres.
              </div>
            ) : null}
          </CardBody>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Historique des rappels</CardTitle>
            <div className="text-xs text-zinc-500">Mois: {month}</div>
          </CardHeader>
          <CardBody className="pt-0">
            <div className="scrollbar-thin overflow-x-auto">
              <table className="min-w-full text-sm">
                <thead>
                  <tr className="text-left text-xs font-semibold uppercase tracking-wide text-zinc-500">
                    <th className="px-4 py-3">Date</th>
                    <th className="px-4 py-3">Eleve</th>
                    <th className="px-4 py-3">Classe</th>
                    <th className="px-4 py-3">Parent</th>
                    <th className="px-4 py-3">Canal</th>
                    <th className="px-4 py-3">Message</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100">
                  {filteredReminders.map((r) => {
                    const student = toStudent(r);
                    return (
                      <tr key={r.id} className="align-top hover:bg-zinc-50">
                        <td className="px-4 py-4 text-zinc-700">{r.created_at.slice(0, 10)}</td>
                        <td className="px-4 py-4 font-semibold text-zinc-950">{student?.name ?? "-"}</td>
                        <td className="px-4 py-4 text-zinc-700">{student?.class ?? "-"}</td>
                        <td className="px-4 py-4 text-zinc-700">{student?.parent_phone ?? "-"}</td>
                        <td className="px-4 py-4">
                          <span className="inline-flex rounded-full bg-amber-50 px-2 py-1 text-xs font-semibold text-amber-700">
                            {r.channel || "sms"}
                          </span>
                        </td>
                        <td className="px-4 py-4">
                          <span className="block max-w-[280px] truncate text-xs text-zinc-600">{r.message}</span>
                        </td>
                      </tr>
                    );
                  })}
                  {filteredReminders.length === 0 ? (
                    <tr>
                      <td className="px-4 py-10 text-sm text-zinc-500" colSpan={6}>
                        Aucun rappel pour ce mois. Utilisez le bouton Envoyer rappel sur les eleves en retard.
                      </td>
                    </tr>
                  ) : null}
                </tbody>
              </table>
            </div>
          </CardBody>
        </Card>
      </div>
    </div>
  );
}
