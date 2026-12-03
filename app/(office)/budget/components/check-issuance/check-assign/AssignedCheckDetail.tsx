"use client";

import { useState } from "react";
import {
  X,
  FileText,
  CalendarDays,
  CreditCard,
  Send,
  Loader2,
} from "lucide-react";
import Swal from "sweetalert2";

import type { CheckAssignment } from "./AssignedCheck";

type Props = {
  item: CheckAssignment | null;
  open: boolean;
  formatCurrency: (
    value: number | string | null | undefined
  ) => string;
  formatDate: (
    value: string | null | undefined
  ) => string;
  onClose: () => void;
  onSuccess: () => void;
};

export default function AssignedCheckDetails({
  item,
  open,
  formatCurrency,
  formatDate,
  onClose,
  onSuccess,
}: Props) {
  const [adviceDate, setAdviceDate] = useState(
    new Date().toISOString().split("T")[0]
  );
  const [remarks, setRemarks] = useState("");
  const [saving, setSaving] = useState(false);

  if (!open || !item) return null;

  const handleAdvice = async () => {
    if (!adviceDate) {
      Swal.fire({
        icon: "warning",
        title: "Advice date required",
        text: "Please select an advice date.",
      });
      return;
    }

    const confirmation = await Swal.fire({
      icon: "question",
      title: "Prepare Check Advice?",
      text: `Prepare advice for DV ${item.dv_no}?`,
      showCancelButton: true,
      confirmButtonText: "Yes, Advice",
      confirmButtonColor: "#557992",
    });

    if (!confirmation.isConfirmed) return;

    try {
      setSaving(true);

      const response = await fetch(
        "/budget/api/check-issuance/check-advice",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            check_assign_ids: [
              item.check_assign_id,
            ],
            advice_date: adviceDate,
            remarks,
          }),
        }
      );

      const result = await response.json();

      if (!response.ok) {
        throw new Error(
          result?.message ||
            result?.error ||
            "Failed to prepare check advice."
        );
      }

      await Swal.fire({
        icon: "success",
        title: "Check Advised",
        text:
          result?.message ||
          `DV ${item.dv_no} successfully advised.`,
        confirmButtonColor: "#557992",
      });

      onClose();
      onSuccess();
    } catch (error) {
      console.error("Advice error:", error);

      Swal.fire({
        icon: "error",
        title: "Advice Failed",
        text:
          error instanceof Error
            ? error.message
            : "Failed to prepare check advice.",
      });
    } finally {
      setSaving(false);
    }
  };

  const fieldClass =
    "w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-[#6689A5] focus:ring-2 focus:ring-[#6689A5]/20";

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-3 sm:p-5">
      <div className="flex max-h-[95vh] w-full max-w-3xl flex-col overflow-hidden rounded-xl bg-white shadow-2xl">

        {/* HEADER */}
        <div className="flex items-center justify-between border-b border-slate-200 bg-[#EDF3F7] px-5 py-4">
          <div className="flex items-center gap-3">
            <div className="rounded-lg bg-[#6689A5] p-2 text-white">
              <FileText size={20} />
            </div>

            <div>
              <h2 className="text-lg font-semibold text-slate-800">
                Assigned Check Details
              </h2>
              <p className="text-xs text-slate-500">
                DV No. {item.dv_no}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="rounded-lg p-2 text-slate-500 hover:bg-white hover:text-slate-800"
          >
            <X size={20} />
          </button>
        </div>

        {/* CONTENT */}
        <div className="flex-1 overflow-y-auto space-y-4 p-5">

          {/* DV DETAILS */}
          <section className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="mb-4 flex items-center gap-2">
              <FileText
                size={18}
                className="text-[#6689A5]"
              />

              <h3 className="font-semibold text-slate-800">
                Disbursement Voucher
              </h3>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">

              <DetailField
                label="DV Number"
                value={item.dv_no}
              />

              <DetailField
                label="DV Date"
                value={formatDate(item.dv_date)}
              />

              <DetailField
                label="Payee"
                value={item.payee}
              />

              <DetailField
                label="DV ID"
                value={item.dv_id}
              />

              <div className="sm:col-span-2">
                <DetailField
                  label="Particulars"
                  value={item.particulars}
                />
              </div>

            </div>
          </section>

          {/* CHECK DETAILS */}
          <section className="rounded-xl border border-blue-200 bg-blue-50/50 p-4">
            <div className="mb-4 flex items-center gap-2">
              <CreditCard
                size={18}
                className="text-blue-600"
              />

              <h3 className="font-semibold text-slate-800">
                Check Assignment
              </h3>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">

              <DetailField
                label="Check Number"
                value={item.check_number}
                highlight
              />

              <DetailField
                label="Check Date"
                value={formatDate(item.check_date)}
              />

              <DetailField
                label="Assignment Date"
                value={
                  item.assigned_at
                    ? formatDate(item.assigned_at)
                    : "—"
                }
              />

              <DetailField
                label="Amount"
                value={formatCurrency(item.amount)}
                highlight
              />

              <div className="sm:col-span-2">
                <DetailField
                  label="Assignment ID"
                  value={item.check_assign_id}
                />
              </div>

            </div>
          </section>

          {/* ADVICE */}
          <section className="rounded-xl border border-slate-200 bg-slate-50 p-4">
            <div className="mb-4 flex items-center gap-2">
              <Send
                size={18}
                className="text-[#6689A5]"
              />

              <h3 className="font-semibold text-slate-800">
                Check Advice
              </h3>
            </div>

            <div className="space-y-4">

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-600">
                  Advice Date
                </label>

                <div className="relative">
                  <CalendarDays
                    size={16}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                  />

                  <input
                    type="date"
                    value={adviceDate}
                    onChange={(e) =>
                      setAdviceDate(e.target.value)
                    }
                    disabled={saving}
                    className={`${fieldClass} pl-10`}
                  />
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-600">
                  Remarks
                </label>

                <textarea
                  value={remarks}
                  onChange={(e) =>
                    setRemarks(e.target.value)
                  }
                  disabled={saving}
                  rows={3}
                  placeholder="Enter remarks (optional)..."
                  className={fieldClass}
                />
              </div>

            </div>
          </section>

        </div>

        {/* FOOTER */}
        <div className="flex flex-col-reverse gap-2 border-t border-slate-200 bg-slate-50 px-5 py-4 sm:flex-row sm:justify-end">

          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-100 disabled:opacity-50"
          >
            Close
          </button>

          <button
            type="button"
            onClick={handleAdvice}
            disabled={saving}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#6689A5] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#557992] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {saving ? (
              <>
                <Loader2
                  size={16}
                  className="animate-spin"
                />
                Processing...
              </>
            ) : (
              <>
                <Send size={16} />
                Advice
              </>
            )}
          </button>

        </div>
      </div>
    </div>
  );
}

function DetailField({
  label,
  value,
  highlight = false,
}: {
  label: string;
  value: string;
  highlight?: boolean;
}) {
  return (
    <div>
      <p className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-slate-500">
        {label}
      </p>

      <p
        className={`break-words text-sm ${
          highlight
            ? "font-semibold text-blue-700"
            : "font-medium text-slate-800"
        }`}
      >
        {value || "—"}
      </p>
    </div>
  );
}