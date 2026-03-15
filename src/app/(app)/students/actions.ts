"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { requireSchool } from "@/lib/school";
import { sendReminder } from "@/lib/notifications/send";
import { defaultPaymentDate, monthStartDate, normalizeMonth } from "@/lib/month";
import { safeRedirectPath, withSearchParam } from "@/lib/redirects";

function getString(formData: FormData, key: string) {
  const value = formData.get(key);
  return typeof value === "string" ? value.trim() : "";
}

function getOptionalString(formData: FormData, key: string) {
  const value = getString(formData, key);
  return value.length ? value : null;
}

function getInt(formData: FormData, key: string) {
  const value = getString(formData, key);
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) ? parsed : 0;
}

function actionReturnTo(formData: FormData, fallback: string) {
  const candidate = safeRedirectPath(formData.get("return_to"));
  return candidate ?? fallback;
}

export async function saveStudent(formData: FormData) {
  const supabase = await createClient();
  const { schoolId } = await requireSchool(supabase);

  const month = normalizeMonth(formData.get("month"));
  const id = getOptionalString(formData, "id");
  const name = getString(formData, "name");
  const className = getString(formData, "class");
  const parentPhone = getOptionalString(formData, "parent_phone");
  const monthlyFee = getInt(formData, "monthly_fee");
  const returnTo = actionReturnTo(formData, `/students?month=${encodeURIComponent(month)}`);

  if (!name || !className) {
    const url = new URL("/students/add", "http://local");
    if (id) url.searchParams.set("id", id);
    url.searchParams.set("month", month);
    url.searchParams.set("error", "missing");
    redirect(`${url.pathname}${url.search}`);
  }

  if (id) {
    const { error } = await supabase
      .from("students")
      .update({
        name,
        class: className,
        parent_phone: parentPhone,
        monthly_fee: monthlyFee,
      })
      .eq("id", id)
      .eq("school_id", schoolId);

    if (error) throw error;
  } else {
    const { error } = await supabase.from("students").insert({
      school_id: schoolId,
      name,
      class: className,
      parent_phone: parentPhone,
      monthly_fee: monthlyFee,
    });

    if (error) throw error;
  }

  revalidatePath("/dashboard");
  revalidatePath("/students");
  revalidatePath("/reminders");
  
  // Force clean redirect to list for additions, rely on returnTo for edits/fallbacks
  const finalRedirect = id ? returnTo : `/students?month=${encodeURIComponent(month)}`;
  redirect(withSearchParam(finalRedirect, "toast", "student_saved"));
}

export async function deleteStudent(formData: FormData) {
  const supabase = await createClient();
  const { schoolId } = await requireSchool(supabase);

  const id = getString(formData, "student_id");
  if (!id) return;

  const { error } = await supabase.from("students").delete().eq("id", id).eq("school_id", schoolId);
  if (error) throw error;

  revalidatePath("/dashboard");
  revalidatePath("/students");
  revalidatePath("/payments");
  revalidatePath("/reminders");
  redirect(withSearchParam(actionReturnTo(formData, "/students"), "toast", "student_deleted"));
}

export async function markStudentPaid(formData: FormData) {
  const supabase = await createClient();
  const { schoolId } = await requireSchool(supabase);

  const id = getString(formData, "student_id");
  const method = getOptionalString(formData, "method") ?? "cash";
  const month = normalizeMonth(formData.get("month"));
  const returnTo = actionReturnTo(formData, `/students?month=${encodeURIComponent(month)}`);
  if (!id) return;

  const { data: student, error: studentError } = await supabase
    .from("students")
    .select("id,monthly_fee")
    .eq("id", id)
    .eq("school_id", schoolId)
    .maybeSingle();

  if (studentError) throw studentError;
  if (!student) return;

  const billingMonth = monthStartDate(month);
  const { data: existingPayments, error: paymentsError } = await supabase
    .from("payments")
    .select("amount")
    .eq("student_id", id)
    .eq("billing_month", billingMonth);

  if (paymentsError) throw paymentsError;
  const alreadyPaid = (existingPayments ?? []).reduce((sum, p) => sum + (p.amount ?? 0), 0);
  const fee = student.monthly_fee ?? 0;
  const remaining = Math.max(fee - alreadyPaid, 0);

  if (remaining <= 0) {
    redirect(withSearchParam(returnTo, "toast", "already_paid"));
  }

  const paymentDate = defaultPaymentDate();
  const { error: paymentError } = await supabase.from("payments").insert({
    student_id: id,
    amount: remaining,
    payment_date: paymentDate,
    billing_month: billingMonth,
    method,
  });
  if (paymentError) throw paymentError;

  const { error: updateError } = await supabase
    .from("students")
    .update({ payment_status: "paid" })
    .eq("id", id)
    .eq("school_id", schoolId);
  if (updateError) throw updateError;

  revalidatePath("/dashboard");
  revalidatePath("/students");
  revalidatePath("/payments");
  revalidatePath("/reminders");
  redirect(withSearchParam(returnTo, "toast", "payment_recorded"));
}

export async function sendParentReminder(formData: FormData) {
  const supabase = await createClient();
  const { schoolId } = await requireSchool(supabase);

  const id = getString(formData, "student_id");
  const month = normalizeMonth(formData.get("month"));
  const returnTo = actionReturnTo(formData, `/students?month=${encodeURIComponent(month)}`);
  if (!id) return;

  const { data: student, error } = await supabase
    .from("students")
    .select("id,name,parent_phone,monthly_fee")
    .eq("id", id)
    .eq("school_id", schoolId)
    .maybeSingle();

  if (error) throw error;
  if (!student) return;

  if (!student.parent_phone) {
    redirect(withSearchParam(returnTo, "error", "phone_missing"));
  }

  const reminderMonth = monthStartDate(month);
  const { data: payments, error: paymentsError } = await supabase
    .from("payments")
    .select("amount")
    .eq("student_id", id)
    .eq("billing_month", reminderMonth);
  if (paymentsError) throw paymentsError;

  const alreadyPaid = (payments ?? []).reduce((sum, p) => sum + (p.amount ?? 0), 0);
  const fee = student.monthly_fee ?? 0;
  if (alreadyPaid >= fee) {
    redirect(withSearchParam(returnTo, "toast", "already_paid"));
  }

  const message = "Bonjour, les frais scolaires de votre enfant sont en attente. Merci.";

  const { data: insertedReminder, error: insertError } = await supabase
    .from("reminders")
    .insert({ student_id: id, billing_month: reminderMonth, channel: "sms", message })
    .select("id");

  if (insertError) {
    if (insertError.code === "23505") {
      redirect(withSearchParam(returnTo, "toast", "reminder_already_sent"));
    }
    throw insertError;
  }

  const reminderId = (insertedReminder ?? [])[0]?.id;
  try {
    await sendReminder({ to: student.parent_phone, message });
  } catch {
    if (reminderId) {
      await supabase.from("reminders").delete().eq("id", reminderId);
    } else {
      await supabase.from("reminders").delete().eq("student_id", id).eq("billing_month", reminderMonth);
    }
    redirect(withSearchParam(returnTo, "error", "reminder_failed"));
  }

  revalidatePath("/dashboard");
  revalidatePath("/students");
  revalidatePath("/reminders");
  redirect(withSearchParam(returnTo, "toast", "reminder_sent"));
}
