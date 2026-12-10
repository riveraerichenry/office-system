
"use client";

import {
  X,
  FileText,
  Receipt,
  Wallet,
} from "lucide-react";

export type DVDetailItem = {
  id: string;
  obr_id: string;
  obr_no: string;
  account_code?: string;
  particulars?: string;
  amount: number | string;
};

export type DVDetailRecord = {
  id: string;
  dv_no: string;
  dv_date: string;
  payee: string;
  payor?: string;
  particulars?: string;

  // Financial amounts
  grand_total: number | string;
  total_deductions?: number | string | null;
  net_amount?: number | string | null;

  status?: string;
  created_at?: string;

  // Remittance DVs may not have attached OBR items.
  items: DVDetailItem[];
};

interface Props {
  data: DVDetailRecord;
  onClose: () => void;
  onIssueCheck?: (data: DVDetailRecord) => void;
}

const formatCurrency = (
  value: number | string | null | undefined
) =>
  new Intl.NumberFormat("en-PH", {
    style: "currency",
    currency: "PHP",
    minimumFractionDigits: 2,
  }).format(Number(value || 0));

const formatDate = (value?: string) => {
  if (!value) return "—";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "—";

  return date.toLocaleDateString("en-PH", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
};

export default function DVDetailsModal({
  data,
  onClose,
  onIssueCheck,
}: Props) {
  const isAssigned =
    String(data.status || "").toLowerCase() === "assigned";

  const items = Array.isArray(data.items) ? data.items : [];

  const grandTotal = Number(data.grand_total || 0);
  const totalDeductions = Number(data.total_deductions || 0);

  const netAmount =
    data.net_amount !== undefined && data.net_amount !== null
      ? Number(data.net_amount)
      : grandTotal - totalDeductions;

  const isRemittance = items.length === 0;

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/50 p-3 sm:p-5">
      <div className="flex max-h-[95vh] w-full max-w-5xl flex-col overflow-hidden rounded-xl bg-white shadow-2xl">

        {/* HEADER */}
        <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
          <div>
            <h2 className="text-lg font-semibold text-slate-800">
              Disbursement Voucher
            </h2>

            <p className="text-xs text-slate-500">
              Voucher details and attached obligation requests
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* BODY */}
        <div className="flex-1 space-y-4 overflow-y-auto p-4">

          {/* DV INFORMATION */}
          <section className="rounded-lg border border-slate-200 p-4">
            <div className="mb-3 flex items-center gap-2 text-sm font-semibold text-slate-700">
              <FileText className="h-4 w-4" />
              DV Information
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <label className="text-xs text-slate-500">
                  DV Number
                </label>
                <p className="font-semibold text-slate-800">
                  {data.dv_no}
                </p>
              </div>

              <div>
                <label className="text-xs text-slate-500">
                  DV Date
                </label>
                <p className="font-medium text-slate-800">
                  {formatDate(data.dv_date)}
                </p>
              </div>

              <div>
                <label className="text-xs text-slate-500">
                  Status
                </label>

                <span
                  className={`mt-1 inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${
                    isAssigned
                      ? "bg-green-100 text-green-700"
                      : "bg-amber-100 text-amber-700"
                  }`}
                >
                  {data.status || "Unassigned"}
                </span>
              </div>

              <div>
                <label className="text-xs text-slate-500">
                  Transaction Type
                </label>

                <p className="font-medium text-slate-800">
                  {isRemittance
                    ? "Trust Liability Remittance"
                    : "Regular Disbursement"}
                </p>
              </div>

              <div>
                <label className="text-xs text-slate-500">
                  Payee
                </label>
                <p className="font-medium text-slate-800">
                  {data.payee || "—"}
                </p>
              </div>

              <div>
                <label className="text-xs text-slate-500">
                  Payor
                </label>
                <p className="font-medium text-slate-800">
                  {data.payor || "—"}
                </p>
              </div>
            </div>

            {/* PARTICULARS */}
            <div className="mt-4">
              <label className="text-xs text-slate-500">
                Particulars
              </label>

              <p className="whitespace-pre-wrap text-sm text-slate-700">
                {data.particulars || "—"}
              </p>
            </div>
          </section>

          {/* ATTACHED OBR */}
          <section className="overflow-hidden rounded-lg border border-slate-200">
            <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
              <div className="flex items-center gap-2 font-semibold text-slate-700">
                <Receipt className="h-4 w-4" />
                Attached OBR
              </div>

              <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600">
                {items.length} OBR(s)
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[600px] text-sm">
                <thead className="bg-slate-50">
                  <tr>
                    <th className="px-3 py-2 text-left text-xs font-medium text-slate-500">
                      OBR Number
                    </th>

                    <th className="px-3 py-2 text-left text-xs font-medium text-slate-500">
                      Account Code
                    </th>

                    <th className="px-3 py-2 text-left text-xs font-medium text-slate-500">
                      Particulars
                    </th>

                    <th className="px-3 py-2 text-right text-xs font-medium text-slate-500">
                      Amount
                    </th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-slate-200">
                  {items.length > 0 ? (
                    items.map((item, index) => (
                      <tr
                        key={item.id || index}
                        className="hover:bg-slate-50"
                      >
                        <td className="px-3 py-2 font-medium text-slate-800">
                          {item.obr_no || "—"}
                        </td>

                        <td className="px-3 py-2 text-slate-600">
                          {item.account_code || "—"}
                        </td>

                        <td className="px-3 py-2 text-slate-600">
                          {item.particulars || "—"}
                        </td>

                        <td className="px-3 py-2 text-right font-medium text-slate-800">
                          {formatCurrency(item.amount)}
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td
                        colSpan={4}
                        className="px-3 py-8 text-center text-slate-500"
                      >
                        {isRemittance
                          ? "No attached OBR records. This is a trust liability remittance."
                          : "No attached OBR records."}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>

          {/* AMOUNT SUMMARY */}
          <section className="rounded-lg border border-slate-200 p-4">
            <div className="mb-3 flex items-center gap-2 text-sm font-semibold text-slate-700">
              <Wallet className="h-4 w-4" />
              Amount Summary
            </div>

            <div className="space-y-3">
              <div className="flex items-center justify-between gap-4">
                <span className="text-sm text-slate-600">
                  Gross Amount
                </span>

                <span className="text-sm font-semibold text-slate-800">
                  {formatCurrency(grandTotal)}
                </span>
              </div>

              <div className="flex items-center justify-between gap-4">
                <span className="text-sm text-slate-600">
                  Total Deductions
                </span>

                <span className="text-sm font-semibold text-red-600">
                  ({formatCurrency(totalDeductions)})
                </span>
              </div>

              <div className="flex items-center justify-between gap-4 border-t border-slate-200 pt-3">
                <span className="text-sm font-bold text-slate-700">
                  Net Amount / Check Amount
                </span>

                <span className="text-lg font-bold text-[#557992]">
                  {formatCurrency(netAmount)}
                </span>
              </div>
            </div>
          </section>
        </div>

        {/* FOOTER */}
        <div className="flex flex-col-reverse gap-2 border-t border-slate-200 bg-white px-4 py-3 sm:flex-row sm:justify-between">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Close
          </button>

          <button
            type="button"
            onClick={() => onIssueCheck?.(data)}
            disabled={isAssigned}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#6689A5] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#557992] disabled:cursor-not-allowed disabled:bg-green-600"
          >
            <Wallet className="h-4 w-4" />
            {isAssigned
              ? "Check Already Assigned"
              : "Issue Check"}
          </button>
        </div>
      </div>
    </div>
  );
}
