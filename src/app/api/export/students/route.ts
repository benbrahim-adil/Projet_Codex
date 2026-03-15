import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { requireSchool } from "@/lib/school";
import { monthStartDate, normalizeMonth } from "@/lib/month";
import { toCsv } from "@/lib/csv";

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

export async function GET(request: NextRequest) {
  const supabase = await createClient();
  const { schoolId } = await requireSchool(supabase);

  const month = normalizeMonth(request.nextUrl.searchParams.get("month"));
  const billingMonth = monthStartDate(month);

  const { data, error } = await supabase
    .from("students")
    .select("id,name,class,parent_phone,monthly_fee")
    .eq("school_id", schoolId)
    .order("name", { ascending: true });

  if (error) throw error;
  const students = (data ?? []) as StudentRow[];

  const studentIds = students.map((s) => s.id);
  const paidByStudent = new Map<string, number>();
  const remindedAtByStudent = new Map<string, string>();

  if (studentIds.length > 0) {
    const { data: paymentData, error: paymentError } = await supabase
      .from("payments")
      .select("student_id,amount")
      .in("student_id", studentIds)
      .eq("billing_month", billingMonth);
    if (paymentError) throw paymentError;

    const payments = (paymentData ?? []) as PaymentRow[];
    for (const p of payments) {
      const prev = paidByStudent.get(p.student_id) ?? 0;
      paidByStudent.set(p.student_id, prev + (p.amount ?? 0));
    }

    const { data: reminderData, error: reminderError } = await supabase
      .from("reminders")
      .select("student_id,created_at")
      .in("student_id", studentIds)
      .eq("billing_month", billingMonth);
    if (reminderError) throw reminderError;

    const reminders = (reminderData ?? []) as ReminderRow[];
    for (const r of reminders) {
      if (!remindedAtByStudent.has(r.student_id)) remindedAtByStudent.set(r.student_id, r.created_at);
    }
  }

  const rows = students.map((s) => {
    const paidAmount = paidByStudent.get(s.id) ?? 0;
    const fee = s.monthly_fee ?? 0;
    const remaining = Math.max(fee - paidAmount, 0);
    const status = paidAmount >= fee ? "Paye" : "En retard";
    const remindedAt = remindedAtByStudent.get(s.id) ?? "";
    return [
      s.name,
      s.class,
      s.parent_phone ?? "",
      fee,
      paidAmount,
      remaining,
      status,
      remindedAt ? "Oui" : "Non",
      remindedAt ? remindedAt.slice(0, 10) : "",
      month,
    ];
  });

  const csv = toCsv(
    ["Nom", "Classe", "Telephone parent", "Frais mensuels", "Recu", "Reste", "Statut", "Rappel envoye", "Date rappel", "Mois"],
    rows,
  );

  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="students-${month}.csv"`,
    },
  });
}
