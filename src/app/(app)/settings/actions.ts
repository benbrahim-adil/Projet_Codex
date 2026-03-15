"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { requireSchool, requireUser } from "@/lib/school";

function getString(formData: FormData, key: string) {
  const value = formData.get(key);
  return typeof value === "string" ? value.trim() : "";
}

export async function createSchool(formData: FormData) {
  const supabase = await createClient();
  const user = await requireUser(supabase);

  const name = getString(formData, "name");
  const email = getString(formData, "email");

  if (!name) redirect("/settings?setup=1&error=missing");

  const { data: school, error: schoolError } = await supabase
    .from("schools")
    .insert({ name, email: email || null, owner_user_id: user.id })
    .select("id")
    .single();

  if (schoolError) throw schoolError;

  const { error: mapError } = await supabase
    .from("school_users")
    .insert({ user_id: user.id, school_id: school.id, role: "admin" });

  if (mapError) throw mapError;

  revalidatePath("/dashboard");
  revalidatePath("/students");
  revalidatePath("/payments");
  redirect("/dashboard?toast=school_created");
}

export async function updateSchool(formData: FormData) {
  const supabase = await createClient();
  const { schoolId } = await requireSchool(supabase);

  const name = getString(formData, "name");
  const email = getString(formData, "email");

  if (!name) redirect("/settings?error=missing");

  const { error } = await supabase
    .from("schools")
    .update({ name, email: email || null })
    .eq("id", schoolId);

  if (error) redirect("/settings?error=update_failed");

  revalidatePath("/dashboard");
  revalidatePath("/settings");
  redirect("/settings?toast=school_updated");
}
