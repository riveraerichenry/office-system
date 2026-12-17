"use client";

import { useEffect, useMemo, useState } from "react";
import {
  X,
  Search,
  RefreshCw,
  Receipt,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";
import Swal from "sweetalert2";

type Liability = {
  deduction_id: string;
  dv_id: string;
  dv_no: string;
  dv_date: string;
  original_payee: string;
  deduction_type: string;
  description?: string | null;
  reference_number?: string | null;
  original_amount: number | string;
  total_settled: number | string;
  reserved_amount: number | string;
  available_balance: number | string;
  reporting_line_id: string;
  line_code?: string | null;
  line_name: string;
};

type Props = {
  open: boolean;
  onClose: () => void;
  onSuccess: () => void;
};

const API = "/budget/api/trust-liability-remittance";

const peso = (value: number | string) =>
  new Intl.NumberFormat("en-PH", {
    style: "currency",
    currency: "PHP",
    minimumFractionDigits: 2,
  }).format(Number(value || 0));

const today = () => {
  const date = new Date();
  const local = new Date(
    date.getTime() - date.getTimezoneOffset() * 60000
  );
  return local.toISOString().slice(0, 10);
};

const inputClass =
  "w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-xs text-slate-700 outline-none transition focus:border-[#6689A5] focus:ring-2 focus:ring-[#6689A5]/20";

const labelClass =
  "mb-1 block text-[11px] font-semibold text-slate-600";

export default function TrustRemittanceModal({
  open,
  onClose,
  onSuccess,
}: Props) {
  const [liabilities, setLiabilities] = useState<Liability[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState("");
  const [dvNo, setDvNo] = useState("");
  const [dvDate, setDvDate] = useState(today());
  const [remarks, setRemarks] = useState(
    "Trust liability remittance"
  );
  const [selected, setSelected] = useState<
    Record<string, string>
  >({});

  const fetchLiabilities = async () => {
    setLoading(true);

    try {
      const response = await fetch(API, {
        method: "GET",
        credentials: "include",
        cache: "no-store",
      });

      const json = await response.json();

      if (!response.ok || !json.success) {
        throw new Error(
          json.message || "Unable to load outstanding liabilities."
        );
      }

      setLiabilities(json.data || []);
    } catch (error) {
      await Swal.fire({
        icon: "error",
        title: "Unable to load liabilities",
        text:
          error instanceof Error
            ? error.message
            : "Request failed.",
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (open) {
      setSelected({});
      setSearch("");
      setDvDate(today());
      void fetchLiabilities();
    }
    // Load only when the modal opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const filtered = useMemo(() => {
    const keyword = search.toLowerCase().trim();

    if (!keyword) return liabilities;

    return liabilities.filter((item) =>
      [
        item.dv_no,
        item.original_payee,
        item.deduction_type,
        item.line_name,
        item.line_code,
        item.reference_number,
      ].some((value) =>
        String(value || "").toLowerCase().includes(keyword)
      )
    );
  }, [liabilities, search]);

  const selectedItems = useMemo(() => {
    return liabilities
      .filter((item) => {
        const amount = Number(selected[item.deduction_id] || 0);
        return amount > 0;
      })
      .map((item) => ({
        ...item,
        requestedAmount: Number(
          selected[item.deduction_id]
        ),
      }));
  }, [liabilities, selected]);

  const selectedReportingLines = new Set(
    selectedItems.map((item) => item.reporting_line_id)
  );

  const mixedReportingLines = selectedReportingLines.size > 1;

  const totalAmount = selectedItems.reduce(
    (sum, item) => sum + item.requestedAmount,
    0
  );

  const totalAvailable = liabilities.reduce(
    (sum, item) => sum + Number(item.available_balance || 0),
    0
  );

  const updateAmount = (
    item: Liability,
    value: string
  ) => {
    setSelected((previous) => {
      const next = { ...previous };

      if (!value.trim()) {
        delete next[item.deduction_id];
        return next;
      }

      next[item.deduction_id] = value;
      return next;
    });
  };

  const toggleFullAmount = (item: Liability) => {
    const current = Number(
      selected[item.deduction_id] || 0
    );

    if (current > 0) {
      updateAmount(item, "");
    } else {
      updateAmount(
        item,
        Number(item.available_balance).toFixed(2)
      );
    }
  };

  const handleCreate = async () => {
    if (!dvNo.trim()) {
      await Swal.fire(
        "DV number required",
        "Enter the remittance DV number.",
        "warning"
      );
      return;
    }

    if (!dvDate) {
      await Swal.fire(
        "DV date required",
        "Select the remittance DV date.",
        "warning"
      );
      return;
    }

    if (!selectedItems.length) {
      await Swal.fire(
        "No deductions selected",
        "Select at least one outstanding deduction.",
        "warning"
      );
      return;
    }

    if (mixedReportingLines) {
      await Swal.fire(
        "Different reporting lines",
        "Create separate remittance DVs for different trust-liability payees.",
        "warning"
      );
      return;
    }

    const invalid = selectedItems.find(
      (item) =>
        !Number.isFinite(item.requestedAmount) ||
        item.requestedAmount <= 0 ||
        Math.round(item.requestedAmount * 100) >
          Math.round(Number(item.available_balance) * 100)
    );

    if (invalid) {
      await Swal.fire(
        "Invalid settlement amount",
        `The amount for ${invalid.deduction_type} exceeds its available balance.`,
        "warning"
      );
      return;
    }

    const confirmation = await Swal.fire({
      icon: "question",
      title: "Create Trust Remittance DV?",
      html: `
        <div style="text-align:left">
          <p><b>DV Number:</b> ${dvNo}</p>
          <p><b>Payee:</b> ${selectedItems[0].line_name}</p>
          <p><b>Selected deductions:</b> ${selectedItems.length}</p>
          <p><b>Total amount:</b> ${peso(totalAmount)}</p>
        </div>
        <p style="margin-top:12px;font-size:12px;color:#64748b">
          This creates a pending DV and reserves the selected liabilities.
          Payment is recognized only after check release.
        </p>
      `,
      showCancelButton: true,
      confirmButtonText: "Create Remittance DV",
      cancelButtonText: "Review",
      confirmButtonColor: "#6689A5",
    });

    if (!confirmation.isConfirmed) return;

    setSaving(true);

    try {
      const response = await fetch(API, {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          dv_no: dvNo.trim(),
          dv_date: dvDate,
          remarks,
          items: selectedItems.map((item) => ({
            deduction_id: item.deduction_id,
            amount: Number(item.requestedAmount.toFixed(2)),
          })),
        }),
      });

      const json = await response.json();

      if (!response.ok || !json.success) {
        throw new Error(
          json.message || "Unable to create remittance DV."
        );
      }

      await Swal.fire({
        icon: "success",
        title: "Remittance DV created",
        html: `
          <p>DV Number: <b>${json.data.dv_no}</b></p>
          <p>Total Amount: <b>${peso(json.data.net_amount)}</b></p>
          <p style="font-size:12px;color:#64748b;margin-top:8px">
            The voucher is now available in Disbursement Vouchers
            for the existing check issuance process.
          </p>
        `,
      });

      setSelected({});
      onClose();
      onSuccess();
    } catch (error) {
      await Swal.fire({
        icon: "error",
        title: "Unable to create remittance",
        text:
          error instanceof Error
            ? error.message
            : "Request failed.",
      });
    } finally {
      setSaving(false);
    }
  };

  if (!open) return null;

  const grouped = filtered.reduce<Record<string, Liability[]>>(
    (groups, item) => {
      const key = item.reporting_line_id;
      if (!groups[key]) groups[key] = [];
      groups[key].push(item);
      return groups;
    },
    {}
  );

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/50 p-2 backdrop-blur-[2px] sm:p-4">
      <div className="flex max-h-[95vh] w-full max-w-6xl flex-col overflow-hidden rounded-lg border border-slate-200 bg-[#F8FAFC] shadow-2xl">

        {/* HEADER */}
        <div className="flex shrink-0 items-center justify-between border-b border-[#C7D8E3] bg-[#D6E5EF] px-4 py-3 sm:px-5">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#83A8C5] text-white">
              <Receipt size={18} />
            </div>

            <div>
              <h2 className="text-sm font-bold text-[#557992]">
                Trust Liability Remittance
              </h2>
              <p className="mt-0.5 text-[10px] text-slate-600">
                Select outstanding deductions and create a consolidated
                disbursement voucher.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="rounded-md p-1.5 text-slate-500 transition hover:bg-white/60 hover:text-slate-800 disabled:opacity-50"
          >
            <X size={18} />
          </button>
        </div>

        {/* SUMMARY CARDS */}
        <div className="grid shrink-0 grid-cols-1 gap-2 border-b border-slate-200 bg-[#F1F5F9] p-3 sm:grid-cols-3 sm:px-4">
          <div className="rounded-md border border-slate-200 bg-white px-3 py-2">
            <p className="text-[10px] font-medium text-slate-500">
              Outstanding liabilities
            </p>
            <p className="mt-0.5 text-base font-bold tabular-nums text-[#557992]">
              {peso(totalAvailable)}
            </p>
          </div>

          <div className="rounded-md border border-slate-200 bg-white px-3 py-2">
            <p className="text-[10px] font-medium text-slate-500">
              Selected deductions
            </p>
            <p className="mt-0.5 text-base font-bold tabular-nums text-[#557992]">
              {selectedItems.length}
            </p>
          </div>

          <div className="rounded-md border border-[#C7D8E3] bg-[#EAF2F7] px-3 py-2">
            <p className="text-[10px] font-semibold text-[#557992]">
              Remittance total
            </p>
            <p className="mt-0.5 text-base font-bold tabular-nums text-[#557992]">
              {peso(totalAmount)}
            </p>
          </div>
        </div>

        {/* DV DETAILS */}
        <div className="grid shrink-0 grid-cols-1 gap-3 border-b border-slate-200 bg-white p-3 sm:grid-cols-3 sm:px-4">
          <div>
            <label className={labelClass}>
              Remittance DV Number *
            </label>
            <input
              value={dvNo}
              onChange={(e) => setDvNo(e.target.value)}
              placeholder="e.g. TR-2026-001"
              className={inputClass}
            />
          </div>

          <div>
            <label className={labelClass}>DV Date *</label>
            <input
              type="date"
              value={dvDate}
              onChange={(e) => setDvDate(e.target.value)}
              className={inputClass}
            />
          </div>

          <div>
            <label className={labelClass}>Remarks</label>
            <input
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              placeholder="Remittance particulars"
              className={inputClass}
            />
          </div>
        </div>

        {/* SEARCH AND REFRESH */}
        <div className="flex shrink-0 items-center gap-2 border-b border-slate-200 bg-[#F8FAFC] px-3 py-2.5 sm:px-4">
          <Search size={15} className="shrink-0 text-[#83A8C5]" />

          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search DV number, payee, deduction type..."
            className="w-full bg-transparent text-xs text-slate-700 outline-none placeholder:text-slate-400"
          />

          <button
            type="button"
            onClick={() => void fetchLiabilities()}
            disabled={loading || saving}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-md border border-[#C7D8E3] bg-white px-3 py-1.5 text-[10px] font-semibold text-[#557992] transition hover:bg-[#EDF3F7] disabled:opacity-50"
          >
            <RefreshCw
              size={12}
              className={loading ? "animate-spin" : ""}
            />
            Refresh
          </button>
        </div>

        {/* LIABILITY LIST */}
        <div className="min-h-0 flex-1 overflow-auto p-3 sm:p-4">
          {loading ? (
            <div className="py-16 text-center text-xs text-slate-500">
              Loading outstanding trust liabilities...
            </div>
          ) : filtered.length === 0 ? (
            <div className="rounded-md border border-dashed border-slate-300 bg-white py-12 text-center">
              <CheckCircle2
                size={30}
                className="mx-auto text-[#83A8C5]"
              />
              <p className="mt-2 text-xs font-semibold text-slate-700">
                No outstanding liabilities found
              </p>
              <p className="mt-1 text-[10px] text-slate-500">
                There are no matching deductions available for remittance.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {Object.entries(grouped).map(([lineId, items]) => (
                <section
                  key={lineId}
                  className="overflow-hidden rounded-md border border-slate-200 bg-white"
                >
                  {/* REPORTING LINE HEADER */}
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#C7D8E3] bg-[#EDF3F7] px-3 py-2">
                    <div>
                      <p className="text-xs font-bold text-[#557992]">
                        {items[0].line_name}
                      </p>
                      <p className="mt-0.5 text-[10px] text-slate-500">
                        Reporting line: {items[0].line_code || "—"}
                        {" · "}
                        {items.length} deduction(s)
                      </p>
                    </div>

                    <span className="text-[10px] font-semibold text-[#557992]">
                      Available:{" "}
                      {peso(
                        items.reduce(
                          (sum, item) =>
                            sum + Number(item.available_balance),
                          0
                        )
                      )}
                    </span>
                  </div>

                  {/* TABLE */}
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[760px] text-left">
                      <thead className="bg-[#F8FAFC] text-[9px] font-bold uppercase tracking-wide text-slate-500">
                        <tr>
                          <th className="px-3 py-2.5">Original DV</th>
                          <th className="px-3 py-2.5">Deduction</th>
                          <th className="px-3 py-2.5 text-right">
                            Original
                          </th>
                          <th className="px-3 py-2.5 text-right">
                            Settled
                          </th>
                          <th className="px-3 py-2.5 text-right">
                            Available
                          </th>
                          <th className="px-3 py-2.5">Remit Amount</th>
                          <th className="px-3 py-2.5 text-center">
                            Select
                          </th>
                        </tr>
                      </thead>

                      <tbody className="divide-y divide-slate-100">
                        {items.map((item) => {
                          const amount = Number(
                            selected[item.deduction_id] || 0
                          );

                          return (
                            <tr
                              key={item.deduction_id}
                              className={
                                amount > 0
                                  ? "bg-[#EDF3F7]/70"
                                  : "hover:bg-slate-50"
                              }
                            >
                              <td className="px-3 py-2">
                                <p className="text-[11px] font-semibold text-slate-700">
                                  {item.dv_no}
                                </p>
                                <p className="mt-0.5 text-[9px] text-slate-500">
                                  {item.original_payee}
                                </p>
                              </td>

                              <td className="px-3 py-2">
                                <p className="text-[11px] font-semibold text-slate-700">
                                  {item.deduction_type}
                                </p>
                                {item.description && (
                                  <p className="mt-0.5 text-[9px] text-slate-500">
                                    {item.description}
                                  </p>
                                )}
                              </td>

                              <td className="px-3 py-2 text-right text-[10px] tabular-nums text-slate-600">
                                {peso(item.original_amount)}
                              </td>

                              <td className="px-3 py-2 text-right text-[10px] tabular-nums text-slate-600">
                                {peso(item.total_settled)}
                              </td>

                              <td className="px-3 py-2 text-right text-[10px] font-semibold tabular-nums text-[#557992]">
                                {peso(item.available_balance)}
                              </td>

                              <td className="px-3 py-2">
                                <input
                                  type="number"
                                  min="0"
                                  max={Number(item.available_balance)}
                                  step="0.01"
                                  value={
                                    selected[item.deduction_id] ?? ""
                                  }
                                  onChange={(e) =>
                                    updateAmount(item, e.target.value)
                                  }
                                  placeholder="0.00"
                                  className="w-28 rounded-md border border-slate-300 bg-white px-2 py-1.5 text-right text-[10px] tabular-nums text-slate-700 outline-none focus:border-[#6689A5] focus:ring-2 focus:ring-[#6689A5]/20"
                                />
                              </td>

                              <td className="px-3 py-2 text-center">
                                <button
                                  type="button"
                                  onClick={() => toggleFullAmount(item)}
                                  className={`rounded-md px-2.5 py-1.5 text-[9px] font-semibold transition ${
                                    amount > 0
                                      ? "border border-[#C7D8E3] bg-[#D6E5EF] text-[#557992]"
                                      : "border border-slate-200 bg-white text-slate-600 hover:bg-[#EDF3F7]"
                                  }`}
                                >
                                  {amount > 0 ? "Selected" : "Full"}
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </section>
              ))}
            </div>
          )}
        </div>

        {/* MIXED REPORTING LINE WARNING */}
        {mixedReportingLines && (
          <div className="flex shrink-0 items-start gap-2 border-t border-amber-200 bg-amber-50 px-4 py-2.5 text-[10px] text-amber-800">
            <AlertCircle size={14} className="mt-0.5 shrink-0" />
            Selected deductions belong to different reporting lines.
            Create separate remittance DVs for each payee.
          </div>
        )}

        {/* FOOTER */}
        <div className="flex shrink-0 flex-col-reverse gap-3 border-t border-slate-200 bg-white px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-[10px] font-medium text-slate-500">
              Selected remittance amount
            </p>
            <p className="mt-0.5 text-lg font-bold tabular-nums text-[#557992]">
              {peso(totalAmount)}
            </p>
          </div>

          <div className="flex flex-col-reverse gap-2 sm:flex-row">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="rounded-md border border-slate-300 bg-white px-4 py-2 text-[11px] font-semibold text-slate-600 transition hover:bg-slate-50 disabled:opacity-50"
            >
              Cancel
            </button>

            <button
              type="button"
              onClick={() => void handleCreate()}
              disabled={
                saving ||
                loading ||
                selectedItems.length === 0 ||
                mixedReportingLines
              }
              className="rounded-md bg-[#6689A5] px-5 py-2 text-[11px] font-semibold text-white transition hover:bg-[#557992] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {saving ? "Creating..." : "Create Remittance DV"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}