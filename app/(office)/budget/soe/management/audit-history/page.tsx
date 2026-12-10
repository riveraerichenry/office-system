
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Search,
  RefreshCw,
  History,
  Filter,
  ChevronLeft,
  ChevronRight,
  Eye,
  X,
  Clock,
  User,
  FileText,
  Activity,
} from "lucide-react";

type AuditRecord = {
  id: string;
  action: string;
  entity_type: string;
  entity_id: string | null;
  description: string | null;
  old_values: unknown;
  new_values: unknown;
  performed_by: string | null;
  performed_at: string;
};

type Pagination = {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
};

const ACTIONS = [
  "create",
  "update",
  "delete",
  "activate",
  "deactivate",
];

const ENTITY_TYPES = [
  "sector",
  "function",
  "reporting_line",
  "deduction_mapping",
  "account_mapping",
];

function formatDate(value: string) {
  if (!value) return "—";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return value;

  return date.toLocaleString("en-PH", {
    year: "numeric",
    month: "short",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

function formatAction(action: string) {
  return action
    .replaceAll("_", " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function formatEntity(entity: string) {
  return entity
    .replaceAll("_", " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function actionStyle(action: string) {
  switch (action.toLowerCase()) {
    case "create":
      return "bg-emerald-50 text-emerald-700 border-emerald-200";
    case "update":
      return "bg-blue-50 text-blue-700 border-blue-200";
    case "delete":
      return "bg-red-50 text-red-700 border-red-200";
    case "activate":
      return "bg-green-50 text-green-700 border-green-200";
    case "deactivate":
      return "bg-amber-50 text-amber-700 border-amber-200";
    default:
      return "bg-slate-100 text-slate-700 border-slate-200";
  }
}

function formatJson(value: unknown) {
  if (value === null || value === undefined) return "No data";

  if (typeof value === "string") {
    try {
      return JSON.stringify(JSON.parse(value), null, 2);
    } catch {
      return value;
    }
  }

  return JSON.stringify(value, null, 2);
}

function AuditDetailsModal({
  record,
  onClose,
}: {
  record: AuditRecord;
  onClose: () => void;
}) {
  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-3 sm:p-5">
      <div className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 px-5 py-4 sm:px-6">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <History size={19} className="shrink-0 text-[#6689A5]" />
              <h2 className="text-lg font-bold text-slate-800">
                Audit Record Details
              </h2>
            </div>
            <p className="mt-1 break-all text-xs text-slate-500">
              Record ID: {record.id}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-2 text-slate-500 transition hover:bg-slate-100 hover:text-slate-800"
            aria-label="Close audit details"
          >
            <X size={20} />
          </button>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto p-5 sm:p-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="rounded-xl border border-slate-200 p-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                Action
              </p>
              <span
                className={`mt-2 inline-flex rounded-full border px-3 py-1 text-xs font-bold ${actionStyle(record.action)}`}
              >
                {formatAction(record.action)}
              </span>
            </div>

            <div className="rounded-xl border border-slate-200 p-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                Entity Type
              </p>
              <p className="mt-2 font-semibold text-slate-800">
                {formatEntity(record.entity_type)}
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 p-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                Entity ID
              </p>
              <p className="mt-2 break-all font-mono text-xs text-slate-700">
                {record.entity_id || "—"}
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 p-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                Performed At
              </p>
              <p className="mt-2 text-sm font-semibold text-slate-800">
                {formatDate(record.performed_at)}
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 p-4 sm:col-span-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                Performed By
              </p>
              <p className="mt-2 break-all text-sm text-slate-700">
                {record.performed_by || "Not recorded"}
              </p>
            </div>
          </div>

          <div>
            <h3 className="mb-2 text-sm font-bold text-slate-800">
              Description
            </h3>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm leading-6 text-slate-700">
              {record.description || "No description provided."}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <div>
              <h3 className="mb-2 flex items-center gap-2 text-sm font-bold text-slate-800">
                <span className="h-2 w-2 rounded-full bg-red-500" />
                Previous Values
              </h3>
              <pre className="max-h-80 overflow-auto rounded-xl border border-slate-200 bg-slate-950 p-4 text-xs leading-5 text-slate-100">
                {formatJson(record.old_values)}
              </pre>
            </div>

            <div>
              <h3 className="mb-2 flex items-center gap-2 text-sm font-bold text-slate-800">
                <span className="h-2 w-2 rounded-full bg-emerald-500" />
                New Values
              </h3>
              <pre className="max-h-80 overflow-auto rounded-xl border border-slate-200 bg-slate-950 p-4 text-xs leading-5 text-slate-100">
                {formatJson(record.new_values)}
              </pre>
            </div>
          </div>
        </div>

        <div className="flex justify-end border-t border-slate-200 px-5 py-4">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-slate-800 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-700"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}

export default function SOEAuditHistoryPage() {
  const [records, setRecords] = useState<AuditRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedRecord, setSelectedRecord] =
    useState<AuditRecord | null>(null);

  const [search, setSearch] = useState("");
  const [action, setAction] = useState("");
  const [entityType, setEntityType] = useState("");
  const [entityId, setEntityId] = useState("");

  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [pagination, setPagination] = useState<Pagination>({
    page: 1,
    limit: 10,
    total: 0,
    totalPages: 1,
  });

  const fetchRecords = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const params = new URLSearchParams({
        page: String(page),
        limit: String(limit),
      });

      if (search.trim()) params.set("search", search.trim());
      if (action) params.set("action", action);
      if (entityType) params.set("entity_type", entityType);
      if (entityId.trim()) params.set("entity_id", entityId.trim());

      const response = await fetch(
        `/budget/api/soe/management/audit-history?${params.toString()}`,
        { cache: "no-store" }
      );

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message || "Failed to load audit history.");
      }

      setRecords(Array.isArray(result.data) ? result.data : []);

      const paginationData = result.pagination;

      if (paginationData) {
        setPagination({
          page: Number(paginationData.page) || page,
          limit: Number(paginationData.limit) || limit,
          total: Number(paginationData.total) || 0,
          totalPages: Math.max(
            1,
            Number(paginationData.totalPages) || 1
          ),
        });
      } else {
        setPagination({
          page,
          limit,
          total: Array.isArray(result.data) ? result.data.length : 0,
          totalPages: 1,
        });
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "An unexpected error occurred."
      );
      setRecords([]);
    } finally {
      setLoading(false);
    }
  }, [page, limit, search, action, entityType, entityId]);

  useEffect(() => {
    fetchRecords();
  }, [fetchRecords]);

  const summary = useMemo(() => {
    return {
      total: pagination.total,
      displayed: records.length,
      creates: records.filter(
        (record) => record.action.toLowerCase() === "create"
      ).length,
      updates: records.filter(
        (record) => record.action.toLowerCase() === "update"
      ).length,
    };
  }, [records, pagination.total]);

  function resetFilters() {
    setSearch("");
    setAction("");
    setEntityType("");
    setEntityId("");
    setPage(1);
  }

  function changeFilter(
    setter: (value: string) => void,
    value: string
  ) {
    setter(value);
    setPage(1);
  }

  return (
    <div className="min-h-screen space-y-6 bg-slate-50 p-3 sm:p-5 lg:p-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <div className="rounded-xl bg-[#6689A5]/10 p-2.5 text-[#6689A5]">
              <History size={22} />
            </div>
            <div>
              <h1 className="text-xl font-bold text-slate-800 sm:text-2xl">
                SOE Audit History
              </h1>
              <p className="mt-1 text-sm text-slate-500">
                Review recorded changes to SOE management configurations.
              </p>
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={fetchRecords}
          disabled={loading}
          className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 shadow-sm transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <RefreshCw
            size={16}
            className={loading ? "animate-spin" : ""}
          />
          Refresh
        </button>
      </div>

      {/* Summary */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium text-slate-500">
              Total Audit Records
            </p>
            <History size={19} className="text-[#6689A5]" />
          </div>
          <p className="mt-3 text-2xl font-bold text-slate-800">
            {summary.total.toLocaleString()}
          </p>
          <p className="mt-1 text-xs text-slate-400">
            Matching records
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium text-slate-500">
              Displayed Records
            </p>
            <FileText size={19} className="text-blue-600" />
          </div>
          <p className="mt-3 text-2xl font-bold text-slate-800">
            {summary.displayed}
          </p>
          <p className="mt-1 text-xs text-slate-400">
            Current page
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium text-slate-500">
              Create Actions
            </p>
            <Activity size={19} className="text-emerald-600" />
          </div>
          <p className="mt-3 text-2xl font-bold text-slate-800">
            {summary.creates}
          </p>
          <p className="mt-1 text-xs text-slate-400">
            Current page
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium text-slate-500">
              Update Actions
            </p>
            <Activity size={19} className="text-blue-600" />
          </div>
          <p className="mt-3 text-2xl font-bold text-slate-800">
            {summary.updates}
          </p>
          <p className="mt-1 text-xs text-slate-400">
            Current page
          </p>
        </div>
      </div>

      {/* Filters */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="mb-4 flex items-center gap-2">
          <Filter size={17} className="text-[#6689A5]" />
          <h2 className="font-bold text-slate-800">Filters</h2>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-5">
          <div className="relative xl:col-span-2">
            <Search
              size={17}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
            />
            <input
              value={search}
              onChange={(event) =>
                changeFilter(setSearch, event.target.value)
              }
              placeholder="Search description or record..."
              className="w-full rounded-lg border border-slate-300 py-2.5 pl-10 pr-3 text-sm outline-none transition focus:border-[#6689A5] focus:ring-2 focus:ring-[#6689A5]/20"
            />
          </div>

          <select
            value={action}
            onChange={(event) =>
              changeFilter(setAction, event.target.value)
            }
            className="rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-[#6689A5]"
          >
            <option value="">All Actions</option>
            {ACTIONS.map((item) => (
              <option key={item} value={item}>
                {formatAction(item)}
              </option>
            ))}
          </select>

          <select
            value={entityType}
            onChange={(event) =>
              changeFilter(setEntityType, event.target.value)
            }
            className="rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-[#6689A5]"
          >
            <option value="">All Entity Types</option>
            {ENTITY_TYPES.map((item) => (
              <option key={item} value={item}>
                {formatEntity(item)}
              </option>
            ))}
          </select>

          <input
            value={entityId}
            onChange={(event) =>
              changeFilter(setEntityId, event.target.value)
            }
            placeholder="Filter by Entity ID"
            className="min-w-0 rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-[#6689A5]"
          />
        </div>

        <div className="mt-3 flex justify-end">
          <button
            type="button"
            onClick={resetFilters}
            className="text-sm font-semibold text-slate-500 transition hover:text-slate-800"
          >
            Clear Filters
          </button>
        </div>
      </div>

      {/* Error */}
      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {error}
        </div>
      )}

      {/* Records */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-col gap-2 border-b border-slate-200 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
          <div>
            <h2 className="font-bold text-slate-800">
              Audit Records
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Detailed history of recorded SOE management actions
            </p>
          </div>

          <div className="flex items-center gap-2">
            <label
              htmlFor="audit-limit"
              className="text-xs text-slate-500"
            >
              Rows:
            </label>
            <select
              id="audit-limit"
              value={limit}
              onChange={(event) => {
                setLimit(Number(event.target.value));
                setPage(1);
              }}
              className="rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-sm"
            >
              {[10, 25, 50, 100].map((value) => (
                <option key={value} value={value}>
                  {value}
                </option>
              ))}
            </select>
          </div>
        </div>

        {loading ? (
          <div className="flex min-h-64 flex-col items-center justify-center gap-3 text-slate-500">
            <RefreshCw size={25} className="animate-spin text-[#6689A5]" />
            <p className="text-sm">Loading audit history...</p>
          </div>
        ) : records.length === 0 ? (
          <div className="flex min-h-64 flex-col items-center justify-center px-5 text-center">
            <div className="rounded-full bg-slate-100 p-4">
              <History size={28} className="text-slate-400" />
            </div>
            <h3 className="mt-4 font-semibold text-slate-700">
              No audit records found
            </h3>
            <p className="mt-1 max-w-md text-sm text-slate-500">
              There are no records matching your current filters.
            </p>
          </div>
        ) : (
          <>
            {/* Desktop table */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full min-w-[900px] text-left">
                <thead className="bg-slate-50">
                  <tr className="border-b border-slate-200 text-xs uppercase tracking-wide text-slate-500">
                    <th className="px-5 py-3 font-semibold">Action</th>
                    <th className="px-5 py-3 font-semibold">Entity</th>
                    <th className="px-5 py-3 font-semibold">Description</th>
                    <th className="px-5 py-3 font-semibold">Performed By</th>
                    <th className="px-5 py-3 font-semibold">Date & Time</th>
                    <th className="px-5 py-3 text-right font-semibold">
                      Details
                    </th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-slate-100">
                  {records.map((record) => (
                    <tr
                      key={record.id}
                      className="transition hover:bg-slate-50"
                    >
                      <td className="whitespace-nowrap px-5 py-4">
                        <span
                          className={`inline-flex rounded-full border px-2.5 py-1 text-xs font-bold ${actionStyle(record.action)}`}
                        >
                          {formatAction(record.action)}
                        </span>
                      </td>

                      <td className="px-5 py-4">
                        <p className="text-sm font-semibold text-slate-800">
                          {formatEntity(record.entity_type)}
                        </p>
                        <p className="mt-1 max-w-48 truncate font-mono text-xs text-slate-400">
                          {record.entity_id || "No entity ID"}
                        </p>
                      </td>

                      <td className="max-w-xs px-5 py-4">
                        <p className="line-clamp-2 text-sm text-slate-600">
                          {record.description || "No description"}
                        </p>
                      </td>

                      <td className="px-5 py-4">
                        <div className="flex max-w-40 items-center gap-2">
                          <User
                            size={15}
                            className="shrink-0 text-slate-400"
                          />
                          <span className="truncate text-sm text-slate-600">
                            {record.performed_by || "Not recorded"}
                          </span>
                        </div>
                      </td>

                      <td className="whitespace-nowrap px-5 py-4">
                        <div className="flex items-center gap-2 text-sm text-slate-600">
                          <Clock
                            size={15}
                            className="shrink-0 text-slate-400"
                          />
                          {formatDate(record.performed_at)}
                        </div>
                      </td>

                      <td className="px-5 py-4 text-right">
                        <button
                          type="button"
                          onClick={() => setSelectedRecord(record)}
                          className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 transition hover:border-[#6689A5] hover:bg-[#6689A5]/5 hover:text-[#6689A5]"
                        >
                          <Eye size={15} />
                          View
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile cards */}
            <div className="space-y-3 p-3 md:hidden">
              {records.map((record) => (
                <div
                  key={record.id}
                  className="rounded-xl border border-slate-200 p-4"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <span
                        className={`inline-flex rounded-full border px-2.5 py-1 text-xs font-bold ${actionStyle(record.action)}`}
                      >
                        {formatAction(record.action)}
                      </span>
                      <h3 className="mt-2 font-bold text-slate-800">
                        {formatEntity(record.entity_type)}
                      </h3>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSelectedRecord(record)}
                      className="shrink-0 rounded-lg border border-slate-200 p-2 text-[#6689A5] hover:bg-slate-50"
                      aria-label="View audit details"
                    >
                      <Eye size={17} />
                    </button>
                  </div>

                  <p className="mt-2 line-clamp-2 text-sm text-slate-600">
                    {record.description || "No description"}
                  </p>

                  <div className="mt-3 space-y-2 border-t border-slate-100 pt-3 text-xs text-slate-500">
                    <div className="flex items-center gap-2">
                      <Clock size={14} />
                      {formatDate(record.performed_at)}
                    </div>
                    <div className="flex items-center gap-2">
                      <User size={14} />
                      <span className="break-all">
                        {record.performed_by || "Not recorded"}
                      </span>
                    </div>
                    {record.entity_id && (
                      <p className="break-all font-mono text-[11px] text-slate-400">
                        ID: {record.entity_id}
                      </p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </>
        )}

        {/* Pagination */}
        <div className="flex flex-col gap-3 border-t border-slate-200 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
          <p className="text-xs text-slate-500">
            Page {pagination.page} of {pagination.totalPages} ·{" "}
            {pagination.total.toLocaleString()} total records
          </p>

          <div className="flex items-center justify-between gap-2 sm:justify-end">
            <button
              type="button"
              disabled={page <= 1 || loading}
              onClick={() => setPage((current) => Math.max(1, current - 1))}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <ChevronLeft size={16} />
              Previous
            </button>

            <button
              type="button"
              disabled={page >= pagination.totalPages || loading}
              onClick={() =>
                setPage((current) =>
                  Math.min(pagination.totalPages, current + 1)
                )
              }
              className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
            >
              Next
              <ChevronRight size={16} />
            </button>
          </div>
        </div>
      </div>

      {selectedRecord && (
        <AuditDetailsModal
          record={selectedRecord}
          onClose={() => setSelectedRecord(null)}
        />
      )}
    </div>
  );
}
