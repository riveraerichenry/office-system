"use client";

import { useState } from "react";

interface Props {
  item: any;
  onClose: () => void;
  onSuccess: () => void;
  formatCurrency: (value: number | string | null | undefined) => string;
  formatDate: (value: string | null | undefined) => string;
}

export default function CheckPostingDetails({
  item,
  onClose,
  onSuccess,
  formatCurrency,
  formatDate,
}: Props) {
  const [postingDate, setPostingDate] = useState(
    new Date().toISOString().split("T")[0]
  );
  const [remarks, setRemarks] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();

    setError("");
    setLoading(true);

    try {
      const response = await fetch(
        "/budget/api/check-issuance/check-posting",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            check_assign_id: item.check_assign_id,
            check_advice_id: item.check_advice_id,
            posting_date: postingDate,
            remarks,
          }),
        }
      );

      const result = await response.json();

      if (!response.ok) {
        throw new Error(
          result.message || result.error || "Failed to post check."
        );
      }

      await onSuccess();
      onClose();
    } catch (err: any) {
      setError(err.message || "An unexpected error occurred.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="w-full max-w-3xl overflow-hidden rounded-xl bg-white shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b px-6 py-4">
          <div>
            <h2 className="text-xl font-semibold text-gray-900">
              Check Posting
            </h2>

            <p className="text-sm text-gray-500">
              Record the posting of an advised check.
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={loading}
            className="rounded-lg px-3 py-2 text-gray-500 hover:bg-gray-100 hover:text-gray-900 disabled:opacity-50"
          >
            ✕
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="max-h-[75vh] space-y-6 overflow-y-auto p-6">
            {/* DV Information */}
            <div className="rounded-lg border border-gray-200 bg-gray-50 p-4">
              <h3 className="mb-3 font-semibold text-gray-800">
                Disbursement Voucher
              </h3>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="text-xs font-medium text-gray-500">
                    DV Number
                  </label>

                  <p className="mt-1 font-semibold text-gray-900">
                    {item.dv_no || "-"}
                  </p>
                </div>

                <div>
                  <label className="text-xs font-medium text-gray-500">
                    DV Date
                  </label>

                  <p className="mt-1 text-gray-900">
                    {formatDate(item.dv_date)}
                  </p>
                </div>

                <div>
                  <label className="text-xs font-medium text-gray-500">
                    Payee
                  </label>

                  <p className="mt-1 text-gray-900">
                    {item.payee || "-"}
                  </p>
                </div>

                <div>
                  <label className="text-xs font-medium text-gray-500">
                    Payor
                  </label>

                  <p className="mt-1 text-gray-900">
                    {item.payor || "-"}
                  </p>
                </div>
              </div>

              {item.dv_particulars && (
                <div className="mt-4">
                  <label className="text-xs font-medium text-gray-500">
                    Particulars
                  </label>

                  <p className="mt-1 whitespace-pre-wrap text-sm text-gray-900">
                    {item.dv_particulars}
                  </p>
                </div>
              )}

              <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label className="text-xs font-medium text-gray-500">
                    Grand Total
                  </label>

                  <p className="mt-1 font-medium text-gray-900">
                    {formatCurrency(item.grand_total)}
                  </p>
                </div>

                <div>
                  <label className="text-xs font-medium text-gray-500">
                    Deductions
                  </label>

                  <p className="mt-1 font-medium text-gray-900">
                    {formatCurrency(item.total_deductions)}
                  </p>
                </div>

                <div>
                  <label className="text-xs font-medium text-gray-500">
                    Net Amount
                  </label>

                  <p className="mt-1 font-semibold text-gray-900">
                    {formatCurrency(item.net_amount)}
                  </p>
                </div>
              </div>
            </div>

            {/* Check Assignment */}
            <div className="rounded-lg border border-blue-200 bg-blue-50 p-4">
              <h3 className="mb-3 font-semibold text-blue-900">
                Check Assignment
              </h3>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="text-xs font-medium text-blue-700">
                    Check Number
                  </label>

                  <p className="mt-1 font-semibold text-blue-950">
                    {item.check_number || "-"}
                  </p>
                </div>

                <div>
                  <label className="text-xs font-medium text-blue-700">
                    Check Date
                  </label>

                  <p className="mt-1 text-blue-950">
                    {formatDate(item.check_date)}
                  </p>
                </div>

                <div className="sm:col-span-2">
                  <label className="text-xs font-medium text-blue-700">
                    Check Amount
                  </label>

                  <p className="mt-1 text-2xl font-bold text-blue-950">
                    {formatCurrency(item.check_amount)}
                  </p>
                </div>

                {item.assignment_remarks && (
                  <div className="sm:col-span-2">
                    <label className="text-xs font-medium text-blue-700">
                      Assignment Remarks
                    </label>

                    <p className="mt-1 whitespace-pre-wrap text-sm text-blue-950">
                      {item.assignment_remarks}
                    </p>
                  </div>
                )}
              </div>
            </div>

            {/* Check Advice */}
            <div className="rounded-lg border border-green-200 bg-green-50 p-4">
              <h3 className="mb-3 font-semibold text-green-900">
                Check Advice
              </h3>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="text-xs font-medium text-green-700">
                    Advice Number
                  </label>

                  <p className="mt-1 font-semibold text-green-950">
                    {item.advice_number || "-"}
                  </p>
                </div>

                <div>
                  <label className="text-xs font-medium text-green-700">
                    Advice Date
                  </label>

                  <p className="mt-1 text-green-950">
                    {formatDate(item.advice_date)}
                  </p>
                </div>

                {item.advice_remarks && (
                  <div className="sm:col-span-2">
                    <label className="text-xs font-medium text-green-700">
                      Advice Remarks
                    </label>

                    <p className="mt-1 whitespace-pre-wrap text-sm text-green-950">
                      {item.advice_remarks}
                    </p>
                  </div>
                )}
              </div>
            </div>

            {/* Posting Form */}
            <div className="space-y-4">
              <h3 className="font-semibold text-gray-900">
                Posting Information
              </h3>

              <div>
                <label
                  htmlFor="postingDate"
                  className="mb-1 block text-sm font-medium text-gray-700"
                >
                  Posting Date
                </label>

                <input
                  id="postingDate"
                  type="date"
                  value={postingDate}
                  onChange={(e) => setPostingDate(e.target.value)}
                  required
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                />
              </div>

              <div>
                <label
                  htmlFor="postingRemarks"
                  className="mb-1 block text-sm font-medium text-gray-700"
                >
                  Remarks
                </label>

                <textarea
                  id="postingRemarks"
                  value={remarks}
                  onChange={(e) => setRemarks(e.target.value)}
                  rows={3}
                  placeholder="Optional posting remarks..."
                  className="w-full resize-y rounded-lg border border-gray-300 px-3 py-2 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                />
              </div>
            </div>

            {/* Error */}
            {error && (
              <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                {error}
              </div>
            )}
          </div>

          {/* Footer */}
          <div className="flex flex-col-reverse gap-3 border-t bg-gray-50 px-6 py-4 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={onClose}
              disabled={loading}
              className="rounded-lg border border-gray-300 px-4 py-2 font-medium text-gray-700 hover:bg-gray-100 disabled:opacity-50"
            >
              Cancel
            </button>

            <button
              type="submit"
              disabled={loading || !postingDate}
              className="rounded-lg bg-blue-600 px-5 py-2 font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {loading ? "Posting..." : "Post Check"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}