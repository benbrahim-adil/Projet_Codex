import type { SupabaseClient } from "@supabase/supabase-js";
import { redirect } from "next/navigation";

export async function requireUser(supabase: SupabaseClient) {
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login");
  return user;
}

export async function getSchoolOptional(supabase: SupabaseClient) {
  const user = await requireUser(supabase);

  const { data, error } = await supabase
    .from("school_users")
    .select("school_id, school:schools(name,email)")
    .eq("user_id", user.id)
    .maybeSingle();

  if (error) throw error;
  if (!data?.school_id) {
    return { user, schoolId: null as null, schoolName: null as null, schoolEmail: null as null };
  }

  const school = Array.isArray(data.school) ? data.school[0] : data.school;

  return {
    user,
    schoolId: data.school_id as string,
    schoolName: (school?.name as string | undefined) ?? null,
    schoolEmail: (school?.email as string | undefined) ?? null,
  };
}

export async function requireSchool(supabase: SupabaseClient) {
  const user = await requireUser(supabase);

  const { data, error } = await supabase
    .from("school_users")
    .select("school_id, school:schools(name,email)")
    .eq("user_id", user.id)
    .maybeSingle();

  if (error) throw error;
  if (!data?.school_id) redirect("/settings?setup=1");

  const school = Array.isArray(data.school) ? data.school[0] : data.school;

  return {
    user,
    schoolId: data.school_id as string,
    schoolName: (school?.name as string | undefined) ?? null,
    schoolEmail: (school?.email as string | undefined) ?? null,
  };
}
