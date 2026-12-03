"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Search,
  RefreshCw,
  CheckSquare,
  Square,
} from "lucide-react";

import AssignedCheckDetails from "./AssignedCheckDetail";

export type CheckAssignment = {
  check_assign_id: string;
  dv_id: string;
  dv_no: string;
  dv_date: string;
  payee: string;
  particulars: string;
  check_number: string;
  check_date: string;
  amount: number | string;
  assigned_at?: string;
};

type Props = {
  formatCurrency: (
    value: number | string | null | undefined
  ) => string;
  formatDate: (
    value: string | null | undefined
  ) => string;
  onSelectionChange: (
    selectedIds: string[],
    selectedItems: CheckAssignment[]
  ) => void;
  refreshKey?: number;
};

export default function AssignedCheck({
  formatCurrency,
  formatDate,
  onSelectionChange,
  refreshKey = 0,
}: Props) {
  const [items, setItems] = useState<CheckAssignment[]>([]);
  const [selected, setSelected] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");

  const [detailsOpen, setDetailsOpen] = useState(false);
  const [selectedDetail, setSelectedDetail] =
    useState<CheckAssignment | null>(null);

  // =========================================================
  // FETCH ASSIGNED CHECKS
  // =========================================================
  const fetchAssignedChecks = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const response = await fetch(
        "/budget/api/check-issuance/check-advice/assigned-check",
        {
          method: "GET",
          cache: "no-store",
        }
      );

      const text = await response.text();

      let result: any;

      try {
        result = text ? JSON.parse(text) : {};
      } catch {
        throw new Error(
          `API returned invalid JSON. HTTP ${response.status}.`
        );
      }

      if (!response.ok) {
        throw new Error(
          result?.message ||
            result?.error ||
            `Failed to load assigned checks. HTTP ${response.status}`
        );
      }

      const fetchedItems: CheckAssignment[] =
        Array.isArray(result)
          ? result
          : Array.isArray(result?.data)
          ? result.data
          : Array.isArray(result?.items)
          ? result.items
          : [];

      setItems(fetchedItems);
      setSelected([]);
    } catch (err) {
      console.error("Fetch assigned checks error:", err);

      setError(
        err instanceof Error
          ? err.message
          : "Failed to load assigned checks."
      );

      setItems([]);
      setSelected([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAssignedChecks();
  }, [fetchAssignedChecks, refreshKey]);

  // =========================================================
  // SEARCH
  // =========================================================
  const filteredItems = useMemo(() => {
    const keyword = search.toLowerCase().trim();

    if (!keyword) return items;

    return items.filter((item) =>
      [
        item.dv_no,
        item.payee,
        item.particulars,
        item.check_number,
        item.check_date,
      ]
        .filter(Boolean)
        .some((value) =>
          String(value).toLowerCase().includes(keyword)
        )
    );
  }, [items, search]);

  // =========================================================
  // SELECTED ITEMS
  // =========================================================
  const selectedItems = useMemo(() => {
    return items.filter((item) =>
      selected.includes(item.check_assign_id)
    );
  }, [items, selected]);

  const selectedTotal = useMemo(() => {
    return selectedItems.reduce(
      (total, item) => total + Number(item.amount || 0),
      0
    );
  }, [selectedItems]);

  useEffect(() => {
    onSelectionChange(selected, selectedItems);
  }, [selected, selectedItems, onSelectionChange]);

  // =========================================================
  // TOGGLE SELECTION
  // =========================================================
  const toggleSelection = (id: string) => {
    setSelected((prev) =>
      prev.includes(id)
        ? prev.filter((item) => item !== id)
        : [...prev, id]
    );
  };

  // =========================================================
  // SELECT ALL VISIBLE
  // =========================================================
  const toggleSelectAll = () => {
    const visibleIds = filteredItems.map(
      (item) => item.check_assign_id
    );

    const allSelected = visibleIds.every((id) =>
      selected.includes(id)
    );

    if (allSelected) {
      setSelected((prev) =>
        prev.filter((id) => !visibleIds.includes(id))
      );
    } else {
      setSelected((prev) => {
        const combined = new Set([...prev, ...visibleIds]);
        return Array.from(combined);
      });
    }
  };

  // =========================================================
  // CLEAR SELECTION
  // =========================================================
  const clearSelection = () => {
    setSelected([]);
  };

  const allVisibleSelected =
    filteredItems.length > 0 &&
    filteredItems.every((item) =>
      selected.includes(item.check_assign_id)
    );

  // =========================================================
  // OPEN DETAILS
  // =========================================================
  const openDetails = (item: CheckAssignment) => {
    setSelectedDetail(item);
    setDetailsOpen(true);
  };

  const closeDetails = () => {
    setDetailsOpen(false);
    setSelectedDetail(null);
  };

  const handleAdviceSuccess = () => {
    fetchAssignedChecks();
  };

  // =========================================================
  // UI
  // =========================================================
  return (
    <div className="space-y-4">

      {/* SEARCH AND REFRESH */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">

        <div className="relative w-full sm:max-w-md">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />

          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search DV No., payee, particulars, or check number..."
            className="w-full rounded-lg border border-gray-300 bg-white py-2 pl-10 pr-4 text-sm text-gray-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
          />
        </div>

        <button
          type="button"
          onClick={fetchAssignedChecks}
          disabled={loading}
          className="inline-flex items-center justify-center gap-2 rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <RefreshCw
            className={`h-4 w-4 ${
              loading ? "animate-spin" : ""
            }`}
          />
          Refresh
        </button>
      </div>

      {/* ERROR */}
      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {/* TABLE */}
      <div className="overflow-hidden rounded-xl border border-gray-200 bg-white">
        <div className="overflow-x-auto">
          <table className="min-w-[1250px] w-full text-sm">

            <thead className="bg-gray-50">
              <tr className="border-b border-gray-200">

                <th className="w-12 px-4 py-3 text-center">
                  <button
                    type="button"
                    onClick={toggleSelectAll}
                    disabled={filteredItems.length === 0}
                    className="inline-flex items-center justify-center text-gray-500 hover:text-blue-600 disabled:opacity-40"
                    title="Select all visible"
                  >
                    {allVisibleSelected ? (
                      <CheckSquare className="h-5 w-5 text-blue-600" />
                    ) : (
                      <Square className="h-5 w-5" />
                    )}
                  </button>
                </th>

                <th className="px-4 py-3 text-left font-semibold text-gray-700">
                  DV No.
                </th>

                <th className="px-4 py-3 text-left font-semibold text-gray-700">
                  DV Date
                </th>

                <th className="px-4 py-3 text-left font-semibold text-gray-700">
                  Payee
                </th>

                <th className="px-4 py-3 text-left font-semibold text-gray-700">
                  Particulars
                </th>

                <th className="px-4 py-3 text-left font-semibold text-gray-700">
                  Check No.
                </th>

                <th className="px-4 py-3 text-left font-semibold text-gray-700">
                  Check Date
                </th>

                <th className="px-4 py-3 text-right font-semibold text-gray-700">
                  Amount
                </th>

              </tr>
            </thead>

            <tbody>
              {loading ? (
                <tr>
                  <td
                    colSpan={8}
                    className="px-4 py-12 text-center text-gray-500"
                  >
                    <div className="flex items-center justify-center gap-2">
                      <RefreshCw className="h-4 w-4 animate-spin" />
                      Loading assigned checks...
                    </div>
                  </td>
                </tr>
              ) : filteredItems.length === 0 ? (
                <tr>
                  <td
                    colSpan={8}
                    className="px-4 py-12 text-center text-gray-500"
                  >
                    No assigned checks found.
                  </td>
                </tr>
              ) : (
                filteredItems.map((item) => {
                  const isSelected = selected.includes(
                    item.check_assign_id
                  );

                  return (
                    <tr
                      key={item.check_assign_id}
                      onClick={() => openDetails(item)}
                      className="cursor-pointer border-b border-gray-100 transition-colors hover:bg-[#EDF3F7]"
                      title="Click to view check assignment details"
                    >

                      {/* SELECT */}
                      <td
                        className="px-4 py-3 text-center"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          onClick={() =>
                            toggleSelection(item.check_assign_id)
                          }
                          className="inline-flex items-center justify-center"
                          title="Select check"
                        >
                          {isSelected ? (
                            <CheckSquare className="h-5 w-5 text-blue-600" />
                          ) : (
                            <Square className="h-5 w-5 text-gray-400" />
                          )}
                        </button>
                      </td>

                      {/* DV NUMBER */}
                      <td className="px-4 py-3 font-medium text-gray-900">
                        {item.dv_no}
                      </td>

                      {/* DV DATE */}
                      <td className="px-4 py-3 text-gray-600">
                        {formatDate(item.dv_date)}
                      </td>

                      {/* PAYEE */}
                      <td className="px-4 py-3 text-gray-900">
                        {item.payee}
                      </td>

                      {/* PARTICULARS */}
                      <td className="max-w-[300px] px-4 py-3 text-gray-600">
                        <div className="line-clamp-2">
                          {item.particulars}
                        </div>
                      </td>

                      {/* CHECK NUMBER */}
                      <td className="px-4 py-3">
                        <span className="inline-flex rounded-md border border-blue-200 bg-blue-50 px-3 py-1 font-semibold tracking-wide text-blue-700">
                          {item.check_number || "N/A"}
                        </span>
                      </td>

                      {/* CHECK DATE */}
                      <td className="px-4 py-3 text-gray-600">
                        {formatDate(item.check_date)}
                      </td>

                      {/* AMOUNT */}
                      <td className="px-4 py-3 text-right font-medium text-gray-900">
                        {formatCurrency(item.amount)}
                      </td>

                    </tr>
                  );
                })
              )}
            </tbody>

          </table>
        </div>

        {/* FOOTER */}
        <div className="flex flex-col gap-3 border-t border-gray-200 bg-gray-50 px-4 py-4 sm:flex-row sm:items-center sm:justify-between">

          <div className="flex flex-wrap items-center gap-4 text-sm">
            <span className="text-gray-600">
              Selected:{" "}
              <span className="font-semibold text-gray-900">
                {selected.length}
              </span>
            </span>

            <span className="text-gray-600">
              Selected Total:{" "}
              <span className="font-semibold text-gray-900">
                {formatCurrency(selectedTotal)}
              </span>
            </span>
          </div>

          {selected.length > 0 && (
            <button
              type="button"
              onClick={clearSelection}
              className="text-sm font-medium text-red-600 hover:text-red-700"
            >
              Clear Selection
            </button>
          )}

        </div>
      </div>

      {/* DETAILS MODAL */}
      <AssignedCheckDetails
        open={detailsOpen}
        item={selectedDetail}
        formatCurrency={formatCurrency}
        formatDate={formatDate}
        onClose={closeDetails}
        onSuccess={handleAdviceSuccess}
      />

    </div>
  );
}