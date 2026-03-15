import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { requireSchool } from "@/lib/school";
import { monthStartDate, normalizeMonth } from "@/lib/month";
import { toCsv } from "@/lib/csv";

type ReminderRow = {
  id: string;
  created_at: string;
  channel: string;
  message: string;
  student: { name: string; class: string; parent_phone: string | null } | { name: string; class: string; parent_phone: string | null }[] | null;
};

function toStudent(reminder: ReminderRow) {
  if (!reminder.student) return null;
  return Array.isArray(reminder.student) ? reminder.student[0] : reminder.student;
}

export async function GET(request: NextRequest) {
  const supabase = await createClient();
  await requireSchool(supabase);

  const month = normalizeMonth(request.nextUrl.searchParams.get("month"));
  const billingMonth = monthStartDate(month);

  const { data, error } = await supabase
    .from("reminders")
    .select("id,created_at,channel,message, student:students(name,class,parent_phone)")
    .eq("billing_month", billingMonth)
    .order("created_at", { ascending: false })
    .limit(5000);

  if (error) throw error;
  const reminders = (data ?? []) as ReminderRow[];

  const rows = reminders.map((r) => {
    const student = toStudent(r);
    return [
      r.created_at.slice(0, 19).replace("T", " "),
      student?.name ?? "",
      student?.class ?? "",
      student?.parent_phone ?? "",
      r.channel ?? "",
      r.message ?? "",
      month,
    ];
  });

  const csv = toCsv(["Date", "Eleve", "Classe", "Telephone parent", "Canal", "Message", "Mois"], rows);

  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="reminders-${month}.csv"`,
    },
  });
}
