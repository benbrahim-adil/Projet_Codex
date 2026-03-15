import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { requireSchool } from "@/lib/school";
import { monthStartDate, normalizeMonth } from "@/lib/month";
import { toCsv } from "@/lib/csv";

type PaymentRow = {
  id: string;
  amount: number;
  payment_date: string;
  method: string;
  student: { name: string; class: string; parent_phone: string | null } | { name: string; class: string; parent_phone: string | null }[] | null;
};

function toStudent(payment: PaymentRow) {
  if (!payment.student) return null;
  return Array.isArray(payment.student) ? payment.student[0] : payment.student;
}

export async function GET(request: NextRequest) {
  const supabase = await createClient();
  await requireSchool(supabase);

  const month = normalizeMonth(request.nextUrl.searchParams.get("month"));
  const billingMonth = monthStartDate(month);

  const { data, error } = await supabase
    .from("payments")
    .select("id,amount,payment_date,method, student:students(name,class,parent_phone)")
    .eq("billing_month", billingMonth)
    .order("payment_date", { ascending: false })
    .limit(5000);

  if (error) throw error;
  const payments = (data ?? []) as PaymentRow[];

  const rows = payments.map((p) => {
    const student = toStudent(p);
    return [
      p.payment_date,
      student?.name ?? "",
      student?.class ?? "",
      student?.parent_phone ?? "",
      p.amount ?? 0,
      p.method ?? "",
      month,
    ];
  });

  const csv = toCsv(["Date", "Eleve", "Classe", "Telephone parent", "Montant", "Methode", "Mois"], rows);

  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="payments-${month}.csv"`,
    },
  });
}
