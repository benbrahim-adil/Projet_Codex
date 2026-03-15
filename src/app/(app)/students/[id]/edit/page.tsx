import { redirect } from "next/navigation";
import { normalizeMonth } from "@/lib/month";

export const dynamic = "force-dynamic";

export default async function EditStudentPage(props: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ month?: string }>;
}) {
  const params = await props.params;
  const searchParams = await props.searchParams;

  const id = typeof params.id === "string" ? params.id : "";
  const month = normalizeMonth(searchParams.month);
  if (!id) {
    redirect(`/students?month=${encodeURIComponent(month)}`);
  }
  redirect(`/students/add?id=${encodeURIComponent(id)}&month=${encodeURIComponent(month)}`);
}
