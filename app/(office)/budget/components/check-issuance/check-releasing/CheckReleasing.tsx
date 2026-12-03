"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import CheckReleasingDetails from "./CheckReleasingDetails";

type CheckReleasingItem = {
  check_posting_id: string;
  posting_number: string;
  posting_date: string;
  posting_remarks?: string | null;
  posted_by?: string | null;
  posted_at?: string;

  check_assign_id: string;
  dv_id: string;

  check_number: string;
  check_date: string;
  check_amount: number | string;

  assignment_remarks?: string | null;
  assigned_at?: string;

  signatory_1_id?: string | null;
  signatory_2_id?: string | null;

  check_advice_id: string;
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

  status: string;
};

type Props = {
  formatCurrency: (
    value: number | string | null | undefined
  ) => string;

  formatDate: (
    value: string | null | undefined
  ) => string;

  refreshKey?: number;
};

export default function CheckReleasing({
  formatCurrency,
  formatDate,
  refreshKey = 0,
}: Props) {
  const [items, setItems] = useState<CheckReleasingItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");

  const [selectedItem, setSelectedItem] =
    useState<CheckReleasingItem | null>(null);

  const fetchForReleasing = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const response = await fetch(
        "/budget/api/check-issuance/check-releasing/pending",
        {
          cache: "no-store",
        }
      );

      if (!response.ok) {
        throw new Error("Failed to fetch checks for releasing.");
      }

      const data = await response.json();

      setItems(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error("Check releasing fetch error:", err);

      setError("Unable to load checks for releasing.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchForReleasing();
  }, [fetchForReleasing, refreshKey]);

  const filteredItems = useMemo(() => {
    const term = search.trim().toLowerCase();

    if (!term) return items;

    return items.filter((item) => {
      const searchable = [
        item.dv_no,
        item.payee,
        item.payor,
        item.dv_particulars,
        item.check_number,
        item.advice_number,
        item.posting_number,
        item.check_date,
        item.posting_date,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();

      return searchable.includes(term);
    });
  }, [items, search]);

  const totalAmount = useMemo(() => {
    return filteredItems.reduce(
      (total, item) =>
        total + Number(item.check_amount || 0),
      0
    );
  }, [filteredItems]);

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-semibold text-gray-900">
            Check Releasing
          </h2>

          <p className="text-sm text-gray-500">
            Posted checks awaiting release to their recipients.
          </p>
        </div>

        <button
          type="button"
          onClick={fetchForReleasing}
          disabled={loading}
          className="inline-flex items-center justify-center rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50"
        >
          {loading ? "Refreshing..." : "Refresh"}
        </button>
      </div>

      {/* Summary */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="rounded-xl border bg-white p-4 shadow-sm">
          <p className="text-sm text-gray-500">
            For Releasing
          </p>

          <p className="mt-1 text-2xl font-semibold text-gray-900">
            {filteredItems.length}
          </p>
        </div>

        <div className="rounded-xl border bg-white p-4 shadow-sm">
          <p className="text-sm text-gray-500">
            Total Check Amount
          </p>

          <p className="mt-1 text-2xl font-semibold text-green-700">
            {formatCurrency(totalAmount)}
          </p>
        </div>
      </div>

      {/* Search */}
      <div className="rounded-xl border bg-white p-4 shadow-sm">
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search DV number, payee, check number, posting number..."
          className="w-full rounded-lg border border-gray-300 px-4 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
        />
      </div>

      {/* Error */}
      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {error}
        </div>
      )}

      {/* Table */}
      <div className="overflow-hidden rounded-xl border bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="min-w-[1200px] w-full text-sm">
            <thead className="bg-gray-50">
              <tr className="border-b text-left text-gray-600">
                <th className="px-4 py-3 font-medium">
                  DV No.
                </th>

                <th className="px-4 py-3 font-medium">
                  DV Date
                </th>

                <th className="px-4 py-3 font-medium">
                  Payee
                </th>

                <th className="px-4 py-3 font-medium">
                  Posting No.
                </th>

                <th className="px-4 py-3 font-medium">
                  Posting Date
                </th>

                <th className="px-4 py-3 font-medium">
                  Check No.
                </th>

                <th className="px-4 py-3 font-medium">
                  Check Date
                </th>

                <th className="px-4 py-3 text-right font-medium">
                  Check Amount
                </th>

                <th className="px-4 py-3 text-center font-medium">
                  Status
                </th>
              </tr>
            </thead>

            <tbody>
              {loading && items.length === 0 ? (
                <tr>
                  <td
                    colSpan={9}
                    className="px-4 py-12 text-center text-gray-500"
                  >
                    Loading checks for releasing...
                  </td>
                </tr>
              ) : filteredItems.length === 0 ? (
                <tr>
                  <td
                    colSpan={9}
                    className="px-4 py-12 text-center text-gray-500"
                  >
                    {search
                      ? "No matching checks found."
                      : "No checks for releasing."}
                  </td>
                </tr>
              ) : (
                filteredItems.map((item) => (
                  <tr
                    key={item.check_posting_id}
                    onClick={() => setSelectedItem(item)}
                    className="cursor-pointer border-b last:border-b-0 hover:bg-green-50/50"
                  >
                    <td className="px-4 py-3 font-medium text-blue-700">
                      {item.dv_no}
                    </td>

                    <td className="px-4 py-3 whitespace-nowrap">
                      {formatDate(item.dv_date)}
                    </td>

                    <td className="px-4 py-3">
                      <div className="font-medium text-gray-900">
                        {item.payee}
                      </div>

                      {item.dv_particulars && (
                        <div className="mt-1 max-w-xs truncate text-xs text-gray-500">
                          {item.dv_particulars}
                        </div>
                      )}
                    </td>

                    <td className="px-4 py-3 font-medium">
                      {item.posting_number}
                    </td>

                    <td className="px-4 py-3 whitespace-nowrap">
                      {formatDate(item.posting_date)}
                    </td>

                    <td className="px-4 py-3 font-medium">
                      {item.check_number}
                    </td>

                    <td className="px-4 py-3 whitespace-nowrap">
                      {formatDate(item.check_date)}
                    </td>

                    <td className="px-4 py-3 text-right font-semibold">
                      {formatCurrency(item.check_amount)}
                    </td>

                    <td className="px-4 py-3 text-center">
                      <span className="inline-flex rounded-full bg-amber-100 px-3 py-1 text-xs font-medium text-amber-700">
                        For releasing
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Footer */}
      <div className="flex flex-col gap-2 text-sm text-gray-500 sm:flex-row sm:items-center sm:justify-between">
        <span>
          Showing {filteredItems.length} checks for releasing
        </span>

        <span>
          Total:{" "}
          <strong className="text-gray-900">
            {formatCurrency(totalAmount)}
          </strong>
        </span>
      </div>

      {/* Release Modal */}
      {selectedItem && (
        <CheckReleasingDetails
          item={selectedItem}
          onClose={() => setSelectedItem(null)}
          onSuccess={fetchForReleasing}
          formatCurrency={formatCurrency}
          formatDate={formatDate}
        />
      )}
    </div>
  );
}