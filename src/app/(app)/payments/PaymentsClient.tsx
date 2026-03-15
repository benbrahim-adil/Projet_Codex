"use client";

import Link from "next/link";
import { formatDh } from "@/lib/format";
import { defaultPaymentDate, monthStartDate, normalizeMonth } from "@/lib/month";
import { MonthPicker } from "@/components/MonthPicker";
import { Card, CardBody, CardHeader, CardTitle } from "@/components/ui/Card";
import { Flash, type FlashMessage } from "@/components/ui/Flash";
import { createPayment, updatePayment, deletePayment } from "@/app/(app)/payments/actions";
import { ExportButton } from "@/components/ExportButton";
import { useRouter } from "next/navigation";

// Since we are in a Client Component, we receive data as props or fetch in useEffect.
// However, the cleanest way to fix the USER's specific error with my "simple" rewrite 
// is to ensure the components that use event handlers are Client Components.

type PaymentRow = {
  id: string;
  amount: number;
  payment_date: string;
  method: string;
  student: { name: string; class: string } | { name: string; class: string }[] | null;
};

type StudentRow = {
  id: string;
  name: string;
  class: string;
  monthly_fee: number;
};

function toStudent(payment: PaymentRow) {
  if (!payment.student) return null;
  return Array.isArray(payment.student) ? payment.student[0] : payment.student;
}

export default function PaymentsPage({ 
  students, 
  payments, 
  month, 
  editPayment,
  flash
}: { 
  students: StudentRow[], 
  payments: PaymentRow[], 
  month: string,
  editPayment: any,
  flash: FlashMessage | null
}) {
  const router = useRouter();
  const returnTo = "/payments?month=" + encodeURIComponent(month);
  const totalAmount = payments.reduce((sum, p) => sum + (p.amount ?? 0), 0);

  return (
    <div className="space-y-6 pb-20">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-zinc-900">Gestion des Paiements</h1>
          <p className="text-sm text-zinc-500">Mois : {month}</p>
        </div>
        <div className="flex items-center gap-2">
          <MonthPicker month={month} />
          <ExportButton href={"/api/export/payments?month=" + encodeURIComponent(month)}>
            Exporter
          </ExportButton>
        </div>
      </div>

      <Flash message={flash} />

      {/* Stats Area */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-zinc-200 bg-white p-4 shadow-sm">
          <div className="text-xs font-bold uppercase text-zinc-400">Total Perçu</div>
          <div className="mt-1 text-2xl font-black text-zinc-900">{formatDh(totalAmount)}</div>
        </div>
      </div>

      {/* Form Area */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0">
          <CardTitle>
            {editPayment ? "Modifier le Paiement" : "Nouvel Encaissement"}
          </CardTitle>
          {editPayment && (
            <Link 
              href={"/payments?month=" + encodeURIComponent(month)}
              className="text-xs text-zinc-500 hover:text-zinc-900 underline"
            >
              Annuler la modification
            </Link>
          )}
        </CardHeader>
        <CardBody className="pt-2">
          <form action={editPayment ? updatePayment : createPayment} className="grid grid-cols-1 gap-4 sm:grid-cols-6">
            <input type="hidden" name="month" value={month} />
            <input type="hidden" name="return_to" value={returnTo} />
            {editPayment && <input type="hidden" name="payment_id" value={editPayment.id} />}

            <div className="sm:col-span-2">
              <label className="text-[10px] font-bold uppercase text-zinc-400 px-1">Élève</label>
              <select
                name="student_id"
                required
                defaultValue={editPayment?.student_id ?? ""}
                className="w-full h-11 rounded-lg border border-zinc-200 bg-zinc-50 px-3 text-sm focus:border-zinc-900 focus:ring-0 outline-none"
              >
                <option value="">Sélectionner un élève...</option>
                {students.map(s => (
                  <option key={s.id} value={s.id}>{s.name} ({s.class})</option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-1">
              <label className="text-[10px] font-bold uppercase text-zinc-400 px-1">Montant</label>
              <input
                type="number"
                name="amount"
                required
                min="0"
                defaultValue={editPayment?.amount ?? ""}
                className="w-full h-11 rounded-lg border border-zinc-200 bg-zinc-50 px-3 text-sm focus:border-zinc-900 focus:ring-0 outline-none"
              />
            </div>

            <div className="sm:col-span-1">
              <label className="text-[10px] font-bold uppercase text-zinc-400 px-1">Date</label>
              <input
                type="date"
                name="payment_date"
                required
                defaultValue={editPayment?.payment_date ?? defaultPaymentDate()}
                className="w-full h-11 rounded-lg border border-zinc-200 bg-zinc-50 px-3 text-sm focus:border-zinc-900 focus:ring-0 outline-none"
              />
            </div>

            <div className="sm:col-span-1">
              <label className="text-[10px] font-bold uppercase text-zinc-400 px-1">Méthode</label>
              <select
                name="method"
                required
                defaultValue={editPayment?.method ?? "cash"}
                className="w-full h-11 rounded-lg border border-zinc-200 bg-zinc-50 px-3 text-sm focus:border-zinc-900 focus:ring-0 outline-none uppercase"
              >
                <option value="cash">ESPECES</option>
                <option value="cheque">CHEQUE</option>
                <option value="transfer">VIREMENT</option>
                <option value="card">CARTE</option>
              </select>
            </div>

            <div className="sm:col-span-1 flex items-end">
              <button 
                type="submit"
                className="w-full h-11 rounded-lg bg-zinc-900 text-sm font-bold text-white hover:bg-zinc-800 transition-all active:scale-[0.98]"
              >
                {editPayment ? "Mettre à jour" : "Valider"}
              </button>
            </div>
          </form>
        </CardBody>
      </Card>

      {/* Table Area */}
      <Card>
        <CardHeader>
          <CardTitle>Historique du Mois</CardTitle>
        </CardHeader>
        <CardBody className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead>
                <tr className="border-b border-zinc-100 bg-zinc-50/50 text-[10px] font-bold uppercase text-zinc-400">
                  <th className="px-6 py-4">Date</th>
                  <th className="px-6 py-4">Élève / Classe</th>
                  <th className="px-6 py-4 text-right">Montant</th>
                  <th className="px-6 py-4 text-center">Mode</th>
                  <th className="px-6 py-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {payments.map(p => {
                  const s = toStudent(p);
                  return (
                    <tr key={p.id} className="group hover:bg-zinc-50/50 transition-colors">
                      <td className="px-6 py-4 text-zinc-500 font-medium">{p.payment_date}</td>
                      <td className="px-6 py-4">
                        <div className="font-bold text-zinc-900">{s?.name || "Eleve inconnu"}</div>
                        <div className="text-[10px] text-zinc-500 uppercase">{s?.class || "-"}</div>
                      </td>
                      <td className="px-6 py-4 text-right font-black text-zinc-900 whitespace-nowrap">
                        {formatDh(p.amount)}
                      </td>
                      <td className="px-6 py-4 text-center">
                        <span className="inline-flex rounded-full bg-zinc-100 px-2.5 py-0.5 text-[10px] font-bold uppercase text-zinc-600">
                          {p.method}
                        </span>
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex items-center justify-end gap-2">
                          <Link 
                            href={"/payments?month=" + encodeURIComponent(month) + "&edit_id=" + p.id}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-zinc-200 bg-white text-zinc-500 hover:border-zinc-900 hover:text-zinc-900 transition-all"
                          >
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                            </svg>
                          </Link>
                          <form 
                            action={deletePayment} 
                            className="inline"
                            onSubmit={(e) => { if (!window.confirm("Supprimer ce paiement ?")) e.preventDefault(); }}
                          >
                            <input type="hidden" name="payment_id" value={p.id} />
                            <input type="hidden" name="month" value={month} />
                            <button 
                              type="submit"
                              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-rose-200 bg-rose-50 text-rose-500 hover:bg-rose-100 hover:text-rose-700 transition-all"
                            >
                              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                              </svg>
                            </button>
                          </form>
                        </div>
                      </td>
                    </tr>
                  );
                })}
                {payments.length === 0 && (
                  <tr>
                    <td colSpan={5} className="px-6 py-20 text-center text-zinc-400 font-medium">
                      Aucun paiement enregistré pour ce mois.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </CardBody>
      </Card>

      <div className="text-center text-[10px] text-zinc-300">
        SchoolPay Engine v4.2.0 • Extended Stable Build
      </div>
    </div>
  );
}
