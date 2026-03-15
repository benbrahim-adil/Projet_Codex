import { createClient } from "@/lib/supabase/server";
import { formatDh } from "@/lib/format";
import { requireSchool } from "@/lib/school";
import { monthStartDate, normalizeMonth } from "@/lib/month";
import { MonthPicker } from "@/components/MonthPicker";
import { Card, CardBody, CardHeader, CardTitle } from "@/components/ui/Card";
import { Flash, type FlashMessage } from "@/components/ui/Flash";
import { SubmitButton } from "@/components/form/SubmitButton";
import { sendParentReminder } from "@/app/(app)/students/actions";
import { MonthLink } from "@/components/MonthLink";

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

type RecentPaymentRow = {
  id: string;
  amount: number;
  payment_date: string;
  method: string;
  student: { name: string; class: string } | { name: string; class: string }[] | null;
};

type ReminderRow = {
  id: string;
  student_id: string;
  created_at: string;
  channel: string;
  student:
    | { name: string; class: string; parent_phone: string | null }
    | { name: string; class: string; parent_phone: string | null }[]
    | null;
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

function toStudent(payment: RecentPaymentRow) {
  if (!payment.student) return null;
  return Array.isArray(payment.student) ? payment.student[0] : payment.student;
}

function toReminderStudent(reminder: ReminderRow) {
  if (!reminder.student) return null;
  return Array.isArray(reminder.student) ? reminder.student[0] : reminder.student;
}

export default async function DashboardPage(props: {
  searchParams: Promise<{ month?: string; toast?: string }>;
}) {
  const searchParams = await props.searchParams;
  const supabase = await createClient();
  const { schoolId } = await requireSchool(supabase);

  const month = normalizeMonth(searchParams.month);
  const billingMonth = monthStartDate(month);

  const toast = typeof searchParams.toast === "string" ? searchParams.toast : null;
  const flash: FlashMessage | null =
    toast === "school_created"
      ? { type: "success", title: "Ecole creee", description: "Vous pouvez maintenant ajouter des eleves et enregistrer des paiements." }
      : null;

  const { data, error } = await supabase
    .from("students")
    .select("id,name,class,parent_phone,monthly_fee")
    .eq("school_id", schoolId)
    .order("created_at", { ascending: false });

  if (error) throw error;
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

  const { data: recentData, error: recentError } = await supabase
    .from("payments")
    .select("id,amount,payment_date,method, student:students(name,class)")
    .eq("billing_month", billingMonth)
    .order("payment_date", { ascending: false })
    .limit(6);
  if (recentError) throw recentError;
  const recentPayments = (recentData ?? []) as RecentPaymentRow[];

  const paidByStudent = new Map<string, number>();
  for (const p of payments) {
    const prev = paidByStudent.get(p.student_id) ?? 0;
    paidByStudent.set(p.student_id, prev + (p.amount ?? 0));
  }

  const totalStudents = students.length;
  const totalExpected = students.reduce((sum, s) => sum + (s.monthly_fee ?? 0), 0);
  const totalReceived = payments.reduce((sum, p) => sum + (p.amount ?? 0), 0);
  const collectionPct = totalExpected > 0 ? Math.min(Math.round((totalReceived / totalExpected) * 100), 100) : 0;
  const remaining = Math.max(totalExpected - totalReceived, 0);
  const surplus = Math.max(totalReceived - totalExpected, 0);

  const { data: reminderData, error: reminderError } = await supabase
    .from("reminders")
    .select("id,student_id,created_at,channel, student:students(name,class,parent_phone)")
    .eq("billing_month", billingMonth)
    .order("created_at", { ascending: false });
  if (reminderError) throw reminderError;
  const reminders = (reminderData ?? []) as ReminderRow[];

  const remindedAtByStudent = new Map<string, string>();
  for (const r of reminders) {
    if (!remindedAtByStudent.has(r.student_id)) remindedAtByStudent.set(r.student_id, r.created_at);
  }

  const paidStudents = students.filter((s) => (paidByStudent.get(s.id) ?? 0) >= (s.monthly_fee ?? 0)).length;
  const lateStudents = totalStudents - paidStudents;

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
  const remindersSent = reminders.length;
  const reminderCoveragePct =
    lateRows.length > 0
      ? Math.min(Math.round(((lateRows.length - lateNeedsReminder.length) / lateRows.length) * 100), 100)
      : 0;

  const preview = students.slice(0, 8).map((s) => ({
    ...s,
    paid: (paidByStudent.get(s.id) ?? 0) >= (s.monthly_fee ?? 0),
  }));

  const returnTo = `/dashboard?month=${encodeURIComponent(month)}`;
  const recentReminders = reminders.slice(0, 5);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-zinc-950">SchoolPay Dashboard</h1>
          <p className="mt-1 text-sm text-zinc-600">Suivi des paiements pour le mois selectionne.</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <MonthPicker month={month} />
          <MonthLink
            href="/students"
            className="inline-flex h-10 items-center justify-center rounded-md bg-zinc-900 px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-zinc-800"
          >
            Voir les eleves
          </MonthLink>
        </div>
      </div>

      <Flash message={flash} />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <StatCard label="Total eleves" value={`${totalStudents}`} />
        <StatCard label="Paye" value={`${paidStudents}`} />
        <StatCard label="En retard" value={`${lateStudents}`} />
        <StatCard label="Total attendu" value={formatDh(totalExpected)} />
        <div className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm">
          <div className="flex flex-col">
            <span className="text-xs font-semibold uppercase tracking-wide text-zinc-500">Total recu</span>
            <span className="text-[10px] uppercase text-zinc-400">Inclut les avances</span>
          </div>
          <div className="mt-1 text-2xl font-semibold tracking-tight text-zinc-950">{formatDh(totalReceived)}</div>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <StatCard label="Rappels envoyes" value={`${remindersSent}`} />
        <StatCard label="A relancer" value={`${lateNeedsReminder.length}`} />
        <StatCard label="Couverture rappels" value={`${reminderCoveragePct}%`} />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Actions rapides</CardTitle>
            <div className="text-xs text-zinc-500">Mois: {month}</div>
          </CardHeader>
          <CardBody>
            <div className="flex flex-wrap gap-2">
              <MonthLink
                href="/students/add"
                className="inline-flex h-9 items-center justify-center rounded-md bg-zinc-900 px-3 text-sm font-semibold text-white shadow-sm hover:bg-zinc-800"
              >
                Ajouter eleve
              </MonthLink>
              <MonthLink
                href="/payments"
                className="inline-flex h-9 items-center justify-center rounded-md border border-zinc-200 bg-white px-3 text-sm font-semibold text-zinc-900 shadow-sm hover:bg-zinc-50"
              >
                Voir paiements
              </MonthLink>
              <MonthLink
                href="/settings"
                className="inline-flex h-9 items-center justify-center rounded-md border border-zinc-200 bg-white px-3 text-sm font-semibold text-zinc-900 shadow-sm hover:bg-zinc-50"
              >
                Reglages
              </MonthLink>
              <MonthLink
                href="/reminders"
                className="inline-flex h-9 items-center justify-center rounded-md border border-zinc-200 bg-white px-3 text-sm font-semibold text-zinc-900 shadow-sm hover:bg-zinc-50"
              >
                Rappels
              </MonthLink>
            </div>

            <div className="mt-4 rounded-xl bg-zinc-50 p-4 text-sm text-zinc-700">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-xs font-semibold uppercase tracking-wide text-zinc-500">Reste a encaisser</div>
                  <div className="mt-1 text-lg font-semibold text-zinc-950">
                    {formatDh(remaining)}
                  </div>
                </div>
                <div className="text-xs text-zinc-500">Base: total frais mensuels</div>
              </div>
              {surplus > 0 ? (
                <div className="mt-2 text-xs text-emerald-700">
                  Surplus encaisse: <span className="font-semibold">{formatDh(surplus)}</span>
                </div>
              ) : null}
              <div className="mt-3">
                <div className="h-2 w-full rounded-full bg-slate-100">
                  <div className="h-2 rounded-full bg-emerald-500" style={{ width: `${collectionPct}%` }} />
                </div>
                <div className="mt-1 text-xs text-slate-500">{collectionPct}% encaisse ce mois</div>
              </div>
            </div>
          </CardBody>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Rappels du mois</CardTitle>
            <MonthLink
              className="text-sm font-semibold text-zinc-900 underline-offset-4 hover:underline"
              href="/reminders"
            >
              Voir tout
            </MonthLink>
          </CardHeader>
          <CardBody className="pt-0">
            <div className="rounded-xl border border-zinc-100 bg-zinc-50 p-4 text-sm text-zinc-700">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-xs font-semibold uppercase tracking-wide text-zinc-500">Dernier rappel</div>
                  <div className="mt-1 text-lg font-semibold text-zinc-950">
                    {reminders[0]?.created_at ? reminders[0].created_at.slice(0, 10) : "-"}
                  </div>
                </div>
                <div className="text-xs text-zinc-500">Couverture: {reminderCoveragePct}%</div>
              </div>
              <div className="mt-3">
                <div className="h-2 w-full rounded-full bg-slate-100">
                  <div className="h-2 rounded-full bg-amber-500" style={{ width: `${reminderCoveragePct}%` }} />
                </div>
              </div>
            </div>

            <div className="mt-4 space-y-2 text-sm">
              {recentReminders.map((r) => {
                const student = toReminderStudent(r);
                return (
                  <div key={r.id} className="flex items-center justify-between gap-2 rounded-lg border border-zinc-100 bg-white px-3 py-2">
                    <div>
                      <div className="font-semibold text-zinc-950">{student?.name ?? "Eleve"}</div>
                      <div className="text-xs text-zinc-500">{student?.class ?? "-"}</div>
                    </div>
                    <div className="text-xs font-semibold text-zinc-600">{r.created_at.slice(0, 10)}</div>
                  </div>
                );
              })}
              {recentReminders.length === 0 ? (
                <div className="rounded-lg border border-dashed border-zinc-200 px-3 py-4 text-xs text-zinc-500">
                  Aucun rappel envoye pour le moment.
                </div>
              ) : null}
            </div>
          </CardBody>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Liste eleves</CardTitle>
            <MonthLink
              className="text-sm font-semibold text-zinc-900 underline-offset-4 hover:underline"
              href="/students"
            >
              Tout voir
            </MonthLink>
          </CardHeader>
          <CardBody className="pt-0">
            <div className="scrollbar-thin overflow-x-auto">
              <table className="min-w-full text-sm">
                <thead>
                  <tr className="text-left text-xs font-semibold uppercase tracking-wide text-zinc-500">
                    <th className="py-2 pr-4">Nom</th>
                    <th className="py-2 pr-4">Classe</th>
                    <th className="py-2 pr-4">Paiement</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100">
                  {preview.map((s) => (
                    <tr key={s.id} className="hover:bg-zinc-50">
                      <td className="py-3 pr-4 font-medium text-zinc-950">{s.name}</td>
                      <td className="py-3 pr-4 text-zinc-700">{s.class}</td>
                      <td className="py-3 pr-4">
                        <StatusPill paid={s.paid} />
                      </td>
                    </tr>
                  ))}
                  {preview.length === 0 ? (
                    <tr>
                      <td className="py-8 text-sm text-zinc-500" colSpan={3}>
                        Aucun eleve pour le moment. Ajoutez votre premier eleve.
                      </td>
                    </tr>
                  ) : null}
                </tbody>
              </table>
            </div>
          </CardBody>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>A relancer</CardTitle>
            <MonthLink
              className="text-sm font-semibold text-zinc-900 underline-offset-4 hover:underline"
              href="/reminders"
            >
              Tout voir
            </MonthLink>
          </CardHeader>
          <CardBody className="pt-0 space-y-2">
            {lateNeedsReminder.slice(0, 5).map((s) => (
              <div key={s.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-zinc-100 bg-white px-3 py-2">
                <div>
                  <div className="font-semibold text-zinc-950">{s.name}</div>
                  <div className="text-xs text-zinc-500">
                    {s.class} - Reste {formatDh(s.remaining)}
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
                    Envoyer
                  </SubmitButton>
                </form>
              </div>
            ))}
            {lateNeedsReminder.length === 0 ? (
              <div className="rounded-lg border border-dashed border-zinc-200 px-3 py-4 text-xs text-zinc-500">
                Tous les retards ont deja recu un rappel pour ce mois.
              </div>
            ) : null}
          </CardBody>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Derniers paiements</CardTitle>
            <MonthLink
              className="text-sm font-semibold text-zinc-900 underline-offset-4 hover:underline"
              href="/payments"
            >
              Voir tout
            </MonthLink>
          </CardHeader>
          <CardBody className="pt-0">
            <div className="scrollbar-thin overflow-x-auto">
              <table className="min-w-full text-sm">
                <thead>
                  <tr className="text-left text-xs font-semibold uppercase tracking-wide text-zinc-500">
                    <th className="py-2 pr-4">Date</th>
                    <th className="py-2 pr-4">Eleve</th>
                    <th className="py-2 pr-4">Classe</th>
                    <th className="py-2 pr-4">Montant</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100">
                  {recentPayments.map((p) => {
                    const student = toStudent(p);
                    return (
                      <tr key={p.id} className="hover:bg-zinc-50">
                        <td className="py-3 pr-4 text-zinc-700">{p.payment_date}</td>
                        <td className="py-3 pr-4 font-medium text-zinc-950">{student?.name ?? "-"}</td>
                        <td className="py-3 pr-4 text-zinc-700">{student?.class ?? "-"}</td>
                        <td className="py-3 pr-4 text-zinc-700">{formatDh(p.amount ?? 0)}</td>
                      </tr>
                    );
                  })}
                  {recentPayments.length === 0 ? (
                    <tr>
                      <td className="py-8 text-sm text-zinc-500" colSpan={4}>
                        Aucun paiement pour ce mois.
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
