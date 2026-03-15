import { createClient } from "@/lib/supabase/server";
import { requireSchool } from "@/lib/school";
import { normalizeMonth, monthStartDate } from "@/lib/month";
import PaymentsClient from "./PaymentsClient";
import type { FlashMessage } from "@/components/ui/Flash";

export const dynamic = "force-dynamic";

export default async function PaymentsPage(props: {
  searchParams: Promise<{ month?: string; toast?: string; error?: string; edit_id?: string }>;
}) {
  const searchParams = await props.searchParams;
  const supabase = await createClient();
  const { schoolId } = await requireSchool(supabase);

  const editId = searchParams.edit_id;
  const month = normalizeMonth(searchParams.month);
  const billingMonth = monthStartDate(month);

  // Status messages
  const toast = searchParams.toast;
  const errorCode = searchParams.error;
  const flash: FlashMessage | null =
    toast === "payment_recorded"
      ? { type: "success", title: "Paiement enregistré" }
      : toast === "payment_updated"
        ? { type: "success", title: "Paiement mis à jour" }
        : toast === "payment_deleted"
          ? { type: "success", title: "Paiement supprimé" }
          : errorCode === "invalid_payment"
            ? { type: "warning", title: "Erreur", description: "Veuillez vérifier les informations du paiement." }
            : errorCode === "unauthorized"
              ? { type: "error", title: "Accès refusé" }
              : null;

  // Data fetching
  const { data: studentsData } = await supabase
    .from("students")
    .select("id, name, class")
    .eq("school_id", schoolId)
    .order("name");
  
  const students = (studentsData ?? []) as any[];

  const { data: paymentsData } = await supabase
    .from("payments")
    .select("id, amount, payment_date, method, student:students(name, class)")
    .eq("billing_month", billingMonth)
    .order("created_at", { ascending: false });

  const payments = (paymentsData ?? []) as any[];

  // Edit payment data
  let editPayment: any = null;
  if (editId) {
    const { data } = await supabase
      .from("payments")
      .select("id, student_id, amount, payment_date, method")
      .eq("id", editId)
      .single();
    if (data) editPayment = data;
  }

  return (
    <PaymentsClient 
      students={students}
      payments={payments}
      month={month}
      editPayment={editPayment}
      flash={flash}
    />
  );
}
