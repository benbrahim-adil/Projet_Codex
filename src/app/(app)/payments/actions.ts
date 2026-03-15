"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { requireSchool } from "@/lib/school";
import { defaultPaymentDate, monthStartDate, normalizeMonth } from "@/lib/month";
import { safeRedirectPath, withSearchParam } from "@/lib/redirects";
import fs from "fs";
import path from "path";

function debugLog(message: string) {
  const logPath = path.join(process.cwd(), "schoolpay_debug.log");
  fs.appendFileSync(logPath, `[ACTION] ${new Date().toISOString()} ${message}\n`);
}

function getString(formData: FormData, key: string) {
  const value = formData.get(key);
  return typeof value === "string" ? value.trim() : "";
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

export async function createPayment(formData: FormData) {
  const supabase = await createClient();
  const { schoolId } = await requireSchool(supabase);

  const month = normalizeMonth(formData.get("month"));
  const billingMonth = monthStartDate(month);
  const returnTo = actionReturnTo(formData, `/payments?month=${encodeURIComponent(month)}`);

  const studentId = getString(formData, "student_id");
  const amount = getInt(formData, "amount");
  const method = getString(formData, "method") || "cash";
  const paymentDate = getString(formData, "payment_date") || defaultPaymentDate();

  if (!studentId || amount <= 0) {
    redirect(withSearchParam(returnTo, "error", "invalid_payment"));
  }

  const { error: insertError } = await supabase.from("payments").insert({
    student_id: studentId,
    amount,
    payment_date: paymentDate,
    billing_month: billingMonth,
    method: method.toLowerCase(),
  });
  if (insertError) throw insertError;

  revalidatePath("/", "layout");
  redirect(withSearchParam(returnTo, "toast", "payment_recorded"));
}

export async function updatePayment(formData: FormData) {
  const supabase = await createClient();
  const { schoolId } = await requireSchool(supabase);

  const paymentId = getString(formData, "payment_id");
  const studentId = getString(formData, "student_id");
  const amount = getInt(formData, "amount");
  const method = (getString(formData, "method") || "cash").toLowerCase();
  const paymentDate = getString(formData, "payment_date") || defaultPaymentDate();
  const month = normalizeMonth(formData.get("month"));
  const returnTo = actionReturnTo(formData, `/payments?month=${encodeURIComponent(month)}`);

  if (!paymentId || !studentId || amount <= 0) {
    redirect(withSearchParam(returnTo, "error", "invalid_payment"));
  }

  // Double check ownership
  const { data: payment } = await supabase
    .from("payments")
    .select("id, student:students(school_id)")
    .eq("id", paymentId)
    .single();

  const currentSchool = Array.isArray(payment?.student) ? payment.student[0]?.school_id : (payment?.student as any)?.school_id;
  if (!payment || currentSchool !== schoolId) {
    redirect(withSearchParam(returnTo, "error", "unauthorized"));
  }

  const { error: updateError } = await supabase
    .from("payments")
    .update({ 
      student_id: studentId,
      amount, 
      method: method === "check" ? "cheque" : method, 
      payment_date: paymentDate 
    })
    .eq("id", paymentId);

  if (updateError) throw updateError;

  revalidatePath("/", "layout");
  redirect(withSearchParam(returnTo, "toast", "payment_updated"));
}

export async function deletePayment(formData: FormData) {
  debugLog("deletePayment triggered");
  const supabase = await createClient();
  const { schoolId } = await requireSchool(supabase);
  
  const paymentId = getString(formData, "payment_id");
  const month = normalizeMonth(formData.get("month"));
  const returnTo = actionReturnTo(formData, `/payments?month=${encodeURIComponent(month)}`);

  debugLog(`Attempting to delete paymentId: ${paymentId} for schoolId: ${schoolId}`);

  if (!paymentId) {
    debugLog("Error: No paymentId provided");
    redirect(withSearchParam(returnTo, "error", "missing_id"));
  }

  // Ownership check
  const { data: payment, error: fetchError } = await supabase
    .from("payments")
    .select("id, student:students(school_id)")
    .eq("id", paymentId)
    .single();

  if (fetchError) debugLog(`Fetch error: ${fetchError.message}`);

  const studentData = payment?.student;
  const currentSchool = Array.isArray(studentData) ? studentData[0]?.school_id : (studentData as any)?.school_id;
  
  debugLog(`Payment found: ${!!payment}, currentSchool: ${currentSchool}`);

  if (!payment || currentSchool !== schoolId) {
    debugLog(`Unauthorized: ${currentSchool} !== ${schoolId}`);
    redirect(withSearchParam(returnTo, "error", "unauthorized"));
  }

  const { error: deleteError } = await supabase.from("payments").delete().eq("id", paymentId);
  
  if (deleteError) {
    debugLog(`Delete error: ${deleteError.message}`);
    throw deleteError;
  }

  debugLog("Delete successful, revalidating and redirecting");
  revalidatePath("/", "layout");
  redirect(withSearchParam(returnTo, "toast", "payment_deleted"));
}

export async function updatePaymentMethod(formData: FormData) {
  const supabase = await createClient();
  const paymentId = getString(formData, "payment_id");
  const method = getString(formData, "method");
  
  if (!paymentId || !method) return;

  await supabase
    .from("payments")
    .update({ method: method.toLowerCase() })
    .eq("id", paymentId);
    
  revalidatePath("/", "layout");
}
