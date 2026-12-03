"use client";

import { useState } from "react";

type CheckReleasingItem = {
  check_posting_id: string;
  posting_number: string;
  posting_date: string;

  check_assign_id: string;
  dv_id: string;

  check_number: string;
  check_date: string;
  check_amount: number | string;

  advice_number: string;
  advice_date: string;

  dv_no: string;
  dv_date: string;
  payee: string;
  payor?: string;
  dv_particulars?: string;

  grand_total: number | string;
  total_deductions: number | string;
  net_amount: number | string;
};

type Props = {
  item: CheckReleasingItem;
  onClose: () => void;
  onSuccess: () => void;
  formatCurrency: (
    value: number | string | null | undefined
  ) => string;
  formatDate: (
    value: string | null | undefined
  ) => string;
};

export default function CheckReleasingDetails({
  item,
  onClose,
  onSuccess,
  formatCurrency,
  formatDate,
}: Props) {
  const [releaseDate, setReleaseDate] = useState(
    new Date().toLocaleDateString("en-CA")
  );

  const [releasedTo, setReleasedTo] = useState(item.payee || "");
  const [recipientIdType, setRecipientIdType] = useState("");
  const [recipientIdNumber, setRecipientIdNumber] = useState("");
  const [remarks, setRemarks] = useState("");

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function handleRelease() {
    if (!releasedTo.trim()) {
      setError("Please enter the recipient name.");
      return;
    }

    if (!releaseDate) {
      setError("Please select the release date.");
      return;
    }

    setSaving(true);
    setError("");

    try {
      const response = await fetch(
        "/budget/api/check-issuance/check-releasing",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            check_posting_id: item.check_posting_id,
            release_date: releaseDate,
            released_to: releasedTo.trim(),
            recipient_id_type: recipientIdType || null,
            recipient_id_number: recipientIdNumber || null,
            remarks: remarks || null,
          }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.error || "Failed to release check."
        );
      }

      onSuccess();
      onClose();
    } catch (err) {
      console.error("Check release error:", err);

      setError(
        err instanceof Error
          ? err.message
          : "Failed to release check."
      );
    } finally {
      setSaving(false);
    }
  }

  const inputClass =
    "w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100";

  const labelClass =
    "mb-1.5 block text-sm font-medium text-gray-700";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3 sm:p-5">
      <div className="flex max-h-[95vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b px-5 py-4">
          <div>
            <h2 className="text-lg font-semibold text-gray-900">
              Release Check
            </h2>

            <p className="text-sm text-gray-500">
              Record the actual release of the check.
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="rounded-lg px-3 py-2 text-gray-500 hover:bg-gray-100 hover:text-gray-900"
          >
            ✕
          </button>
        </div>

        {/* Content */}
        <div className="overflow-y-auto p-5">
          <div className="space-y-5">
            {/* DV Information */}
            <div className="rounded-xl border bg-gray-50 p-4">
              <h3 className="mb-3 font-semibold text-gray-900">
                Disbursement Voucher
              </h3>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <p className="text-xs text-gray-500">
                    DV Number
                  </p>

                  <p className="mt-1 font-medium text-blue-700">
                    {item.dv_no}
                  </p>
                </div>

                <div>
                  <p className="text-xs text-gray-500">
                    DV Date
                  </p>

                  <p className="mt-1 font-medium">
                    {formatDate(item.dv_date)}
                  </p>
                </div>

                <div>
                  <p className="text-xs text-gray-500">
                    Payee
                  </p>

                  <p className="mt-1 font-medium">
                    {item.payee}
                  </p>
                </div>

                <div>
                  <p className="text-xs text-gray-500">
                    Payor
                  </p>

                  <p className="mt-1 font-medium">
                    {item.payor || "-"}
                  </p>
                </div>

                {item.dv_particulars && (
                  <div className="sm:col-span-2">
                    <p className="text-xs text-gray-500">
                      Particulars
                    </p>

                    <p className="mt-1 text-sm">
                      {item.dv_particulars}
                    </p>
                  </div>
                )}
              </div>
            </div>

            {/* Check Information */}
            <div className="rounded-xl border bg-blue-50/50 p-4">
              <h3 className="mb-3 font-semibold text-gray-900">
                Check Information
              </h3>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <p className="text-xs text-gray-500">
                    Check Number
                  </p>

                  <p className="mt-1 font-semibold">
                    {item.check_number}
                  </p>
                </div>

                <div>
                  <p className="text-xs text-gray-500">
                    Check Date
                  </p>

                  <p className="mt-1 font-medium">
                    {formatDate(item.check_date)}
                  </p>
                </div>

                <div>
                  <p className="text-xs text-gray-500">
                    Check Amount
                  </p>

                  <p className="mt-1 text-lg font-semibold text-blue-700">
                    {formatCurrency(item.check_amount)}
                  </p>
                </div>

                <div>
                  <p className="text-xs text-gray-500">
                    Advice Number
                  </p>

                  <p className="mt-1 font-medium">
                    {item.advice_number}
                  </p>
                </div>
              </div>
            </div>

            {/* Posting Information */}
            <div className="rounded-xl border p-4">
              <h3 className="mb-3 font-semibold text-gray-900">
                Posting Information
              </h3>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <p className="text-xs text-gray-500">
                    Posting Number
                  </p>

                  <p className="mt-1 font-medium">
                    {item.posting_number}
                  </p>
                </div>

                <div>
                  <p className="text-xs text-gray-500">
                    Posting Date
                  </p>

                  <p className="mt-1 font-medium">
                    {formatDate(item.posting_date)}
                  </p>
                </div>
              </div>
            </div>

            {/* Release Information */}
            <div className="space-y-4 rounded-xl border border-green-200 bg-green-50/30 p-4">
              <h3 className="font-semibold text-gray-900">
                Release Information
              </h3>

              <div>
                <label className={labelClass}>
                  Release Date
                </label>

                <input
                  type="date"
                  value={releaseDate}
                  onChange={(e) =>
                    setReleaseDate(e.target.value)
                  }
                  className={inputClass}
                />
              </div>

              <div>
                <label className={labelClass}>
                  Released To
                </label>

                <input
                  type="text"
                  value={releasedTo}
                  onChange={(e) =>
                    setReleasedTo(e.target.value)
                  }
                  placeholder="Name of recipient"
                  className={inputClass}
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className={labelClass}>
                    ID Type
                  </label>

                  <input
                    type="text"
                    value={recipientIdType}
                    onChange={(e) =>
                      setRecipientIdType(e.target.value)
                    }
                    placeholder="e.g. Driver's License"
                    className={inputClass}
                  />
                </div>

                <div>
                  <label className={labelClass}>
                    ID Number
                  </label>

                  <input
                    type="text"
                    value={recipientIdNumber}
                    onChange={(e) =>
                      setRecipientIdNumber(e.target.value)
                    }
                    placeholder="Recipient ID number"
                    className={inputClass}
                  />
                </div>
              </div>

              <div>
                <label className={labelClass}>
                  Remarks
                </label>

                <textarea
                  value={remarks}
                  onChange={(e) =>
                    setRemarks(e.target.value)
                  }
                  rows={3}
                  placeholder="Additional release remarks..."
                  className={inputClass}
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
        </div>

        {/* Footer */}
        <div className="flex flex-col-reverse gap-2 border-t bg-gray-50 px-5 py-4 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="rounded-lg border border-gray-300 px-4 py-2.5 text-sm font-medium text-gray-700 hover:bg-white disabled:opacity-50"
          >
            Cancel
          </button>

          <button
            type="button"
            onClick={handleRelease}
            disabled={saving}
            className="rounded-lg bg-green-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-green-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {saving ? "Releasing..." : "Release Check"}
          </button>
        </div>
      </div>
    </div>
  );
}