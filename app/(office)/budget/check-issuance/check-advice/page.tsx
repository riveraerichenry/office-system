
"use client";

import { useCallback, useState } from "react";
import AssignedCheck, {
  type CheckAssignment,
} from "../../components/check-issuance/check-assign/AssignedCheck";

import {
  CalendarDays,
  FileText,
  Printer,
  Save,
  Loader2,
} from "lucide-react";

function getLocalDate(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

export default function DisbursementCheckAdvicePage() {
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [selectedItems, setSelectedItems] = useState<CheckAssignment[]>([]);

  const [adviceDate, setAdviceDate] = useState<string>(getLocalDate());

  const [remarks, setRemarks] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);

  const handleSelectionChange = useCallback(
    (ids: string[], items: CheckAssignment[]) => {
      setSelectedIds(ids);
      setSelectedItems(items);
    },
    []
  );

  const formatCurrency = (
    value: number | string | null | undefined
  ) => {
    return new Intl.NumberFormat("en-PH", {
      style: "currency",
      currency: "PHP",
    }).format(Number(value || 0));
  };

  const formatDate = (value: string | null | undefined) => {
    if (!value) return "";

    // Avoid timezone shifting for date-only values.
    const dateOnly = String(value).slice(0, 10);

    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateOnly);

    if (match) {
      const [, year, month, day] = match;
      return new Date(
        Number(year),
        Number(month) - 1,
        Number(day)
      ).toLocaleDateString("en-PH", {
        year: "numeric",
        month: "short",
        day: "numeric",
      });
    }

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) return String(value);

    return date.toLocaleDateString("en-PH", {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  };

  const totalAmount = selectedItems.reduce(
    (total, item) => total + Number(item.amount || 0),
    0
  );

  const handleSaveAdvice = async () => {
    setError("");
    setSuccess("");

    if (selectedIds.length === 0) {
      setError("Please select at least one assigned check.");
      return;
    }

    // Validate and preserve the date as YYYY-MM-DD.
    const normalizedDate = String(adviceDate).trim();

    if (!/^\d{4}-\d{2}-\d{2}$/.test(normalizedDate)) {
      setError("Invalid advice date. Please select a valid date.");
      return;
    }

    const [year, month, day] = normalizedDate.split("-").map(Number);
    const checkDate = new Date(Date.UTC(year, month - 1, day));

    if (
      checkDate.getUTCFullYear() !== year ||
      checkDate.getUTCMonth() !== month - 1 ||
      checkDate.getUTCDate() !== day
    ) {
      setError("Invalid advice date. Please select a valid date.");
      return;
    }

    try {
      setSaving(true);

      const payload = {
        check_assign_ids: selectedIds,
        advice_date: normalizedDate,
        remarks: remarks.trim(),
      };

      console.log("Preparing check advice:", payload);

      const response = await fetch(
        "/budget/api/check-issuance/check-advice",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify(payload),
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

      setSuccess(
        result?.message || "Check advice successfully prepared."
      );

      setRemarks("");
      setSelectedIds([]);
      setSelectedItems([]);

      // Refresh the assigned-check table.
      setRefreshKey((prev) => prev + 1);
    } catch (err) {
      console.error("Prepare check advice error:", err);

      setError(
        err instanceof Error
          ? err.message
          : "Failed to prepare check advice."
      );
    } finally {
      setSaving(false);
    }
  };

  const handlePrint = () => {
    if (selectedItems.length === 0) {
      setError("Please select checks before printing.");
      return;
    }

    setError("");
    window.print();
  };

  return (
    <div className="space-y-6 p-4 sm:p-6">
      {/* Page Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">
            Disbursement Check Advice
          </h1>

          <p className="mt-1 text-sm text-gray-500">
            Select assigned checks to prepare a check advice.
          </p>
        </div>
      </div>

      {/* Messages */}
      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {error}
        </div>
      )}

      {success && (
        <div className="rounded-lg border border-green-200 bg-green-50 p-4 text-sm text-green-700">
          {success}
        </div>
      )}

      {/* Advice Information */}
      <div className="rounded-xl border border-gray-200 bg-white p-4 sm:p-6">
        <div className="mb-5 flex items-center gap-2">
          <FileText className="h-5 w-5 text-blue-600" />

          <h2 className="text-lg font-semibold text-gray-900">
            Advice Information
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {/* Advice Date */}
          <div>
            <label
              htmlFor="adviceDate"
              className="mb-2 block text-sm font-medium text-gray-700"
            >
              Advice Date
            </label>

            <div className="relative">
              <CalendarDays className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />

              <input
                id="adviceDate"
                type="date"
                value={adviceDate}
                onChange={(e) => setAdviceDate(e.target.value)}
                className="w-full rounded-lg border border-gray-300 bg-white py-2 pl-10 pr-3 text-sm text-gray-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
              />
            </div>
          </div>

          {/* Remarks */}
          <div>
            <label
              htmlFor="remarks"
              className="mb-2 block text-sm font-medium text-gray-700"
            >
              Remarks
            </label>

            <input
              id="remarks"
              type="text"
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              placeholder="Optional remarks..."
              className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
            />
          </div>
        </div>
      </div>

      {/* Assigned Check Table */}
      <div className="rounded-xl border border-gray-200 bg-white p-4 sm:p-6">
        <div className="mb-5">
          <h2 className="text-lg font-semibold text-gray-900">
            Assigned Checks
          </h2>

          <p className="mt-1 text-sm text-gray-500">
            Select the checks that will be included in this advice.
          </p>
        </div>

        <AssignedCheck
          formatCurrency={formatCurrency}
          formatDate={formatDate}
          onSelectionChange={handleSelectionChange}
          refreshKey={refreshKey}
        />
      </div>

      {/* Selected Summary and Actions */}
      <div className="rounded-xl border border-gray-200 bg-white p-4 sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm text-gray-500">
              Selected Checks
            </p>

            <p className="text-xl font-bold text-gray-900">
              {selectedItems.length}
            </p>
          </div>

          <div>
            <p className="text-sm text-gray-500">
              Total Amount
            </p>

            <p className="text-xl font-bold text-gray-900">
              {formatCurrency(totalAmount)}
            </p>
          </div>

          <div className="flex flex-col gap-2 sm:flex-row">
            <button
              type="button"
              onClick={handlePrint}
              disabled={selectedItems.length === 0 || saving}
              className="inline-flex items-center justify-center gap-2 rounded-lg border border-gray-300 bg-white px-4 py-2.5 text-sm font-semibold text-gray-700 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Printer className="h-4 w-4" />
              Print Preview
            </button>

            <button
              type="button"
              onClick={handleSaveAdvice}
              disabled={selectedItems.length === 0 || saving}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {saving ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Preparing...
                </>
              ) : (
                <>
                  <Save className="h-4 w-4" />
                  Prepare Advice
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* PRINT AREA */}
      <div
        id="check-advice-print"
        className="hidden print:block"
      >
        <div className="mx-auto max-w-[900px] text-black">
          <div className="text-center">
            <p className="text-sm">
              Republic of the Philippines
            </p>

            <p className="text-sm">
              Local Government Unit
            </p>

            <h1 className="mt-2 text-xl font-bold uppercase">
              Check Advice
            </h1>
          </div>

          <div className="mt-6 flex justify-between">
            <div>
              <p>
                <strong>Advice Date:</strong>{" "}
                {formatDate(adviceDate)}
              </p>
            </div>
          </div>

          {remarks && (
            <div className="mt-3">
              <strong>Remarks:</strong> {remarks}
            </div>
          )}

          <table className="mt-6 w-full border-collapse text-sm">
            <thead>
              <tr>
                <th className="border border-black px-2 py-2 text-left">
                  DV No.
                </th>

                <th className="border border-black px-2 py-2 text-left">
                  DV Date
                </th>

                <th className="border border-black px-2 py-2 text-left">
                  Payee
                </th>

                <th className="border border-black px-2 py-2 text-left">
                  Check No.
                </th>

                <th className="border border-black px-2 py-2 text-left">
                  Check Date
                </th>

                <th className="border border-black px-2 py-2 text-right">
                  Amount
                </th>
              </tr>
            </thead>

            <tbody>
              {selectedItems.map((item) => (
                <tr key={item.check_assign_id}>
                  <td className="border border-black px-2 py-2">
                    {item.dv_no}
                  </td>

                  <td className="border border-black px-2 py-2">
                    {formatDate(item.dv_date)}
                  </td>

                  <td className="border border-black px-2 py-2">
                    {item.payee}
                  </td>

                  <td className="border border-black px-2 py-2">
                    {item.check_number}
                  </td>

                  <td className="border border-black px-2 py-2">
                    {formatDate(item.check_date)}
                  </td>

                  <td className="border border-black px-2 py-2 text-right">
                    {formatCurrency(item.amount)}
                  </td>
                </tr>
              ))}

              <tr>
                <td
                  colSpan={5}
                  className="border border-black px-2 py-2 text-right font-bold"
                >
                  TOTAL
                </td>

                <td className="border border-black px-2 py-2 text-right font-bold">
                  {formatCurrency(totalAmount)}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* Print Styles */}
      <style jsx global>{`
        @media print {
          body * {
            visibility: hidden !important;
          }

          #check-advice-print,
          #check-advice-print * {
            visibility: visible !important;
          }

          #check-advice-print {
            display: block !important;
            position: absolute !important;
            left: 0 !important;
            top: 0 !important;
            width: 100% !important;
            padding: 20px !important;
          }

          @page {
            size: portrait;
            margin: 15mm;
          }
        }
      `}</style>
    </div>
  );
}
