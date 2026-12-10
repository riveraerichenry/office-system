
"use client";

import { useCallback, useEffect, useState } from "react";
import axios from "axios";
import {
  X,
  Search,
  RefreshCw,
  History,
  Calendar,
  User,
  FileText,
  AlertCircle,
  CheckCircle2,
  XCircle,
  RotateCcw,
  PackageCheck,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";

interface HistoryRecord {
  id: string;
  ris_no: string;
  status: string;
  accountable_officer: string | null;
  action_by: string | null;
  action_date: string | null;
}

interface Props {
  isOpen: boolean;
  onClose: () => void;
}

const ROWS_PER_PAGE = 10;

export default function HistoryTableModal({
  isOpen,
  onClose,
}: Props) {
  const [data, setData] = useState<HistoryRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);

  // ==========================================
  // FETCH HISTORY
  // ==========================================

  const loadHistory = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const response = await axios.get(
        "/api/ris-approval/history"
      );

      setData(
        Array.isArray(response.data?.data)
          ? response.data.data
          : []
      );

      setPage(1);
    } catch (err: any) {
      console.error("RIS History Error:", err);

      setData([]);

      setError(
        err.response?.data?.message ||
          "Unable to load RIS history."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (isOpen) {
      loadHistory();
    }
  }, [isOpen, loadHistory]);

  // ==========================================
  // RESET WHEN MODAL CLOSES
  // ==========================================

  useEffect(() => {
    if (!isOpen) {
      setSearch("");
      setPage(1);
    }
  }, [isOpen]);

  // ==========================================
  // ESCAPE KEY
  // ==========================================

  useEffect(() => {
    if (!isOpen) return;

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
      }
    };

    window.addEventListener("keydown", handleEscape);

    return () => {
      window.removeEventListener("keydown", handleEscape);
    };
  }, [isOpen, onClose]);

  // ==========================================
  // FORMAT DATE
  // ==========================================

  const formatDate = (value: string | null) => {
    if (!value) return "-";

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) return value;

    return date.toLocaleString("en-PH", {
      year: "numeric",
      month: "short",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  // ==========================================
  // STATUS STYLE
  // ==========================================

  const getStatusStyle = (status: string) => {
    switch (status) {
      case "Approved":
        return "bg-green-50 text-green-700 border-green-200";

      case "Rejected":
        return "bg-red-50 text-red-700 border-red-200";

      case "Returned":
        return "bg-amber-50 text-amber-700 border-amber-200";

      case "Issued":
        return "bg-blue-50 text-blue-700 border-blue-200";

      default:
        return "bg-slate-50 text-slate-700 border-slate-200";
    }
  };

  // ==========================================
  // STATUS ICON
  // ==========================================

  const getStatusIcon = (status: string) => {
    switch (status) {
      case "Approved":
        return <CheckCircle2 size={14} />;

      case "Rejected":
        return <XCircle size={14} />;

      case "Returned":
        return <RotateCcw size={14} />;

      case "Issued":
        return <PackageCheck size={14} />;

      default:
        return <FileText size={14} />;
    }
  };

  // ==========================================
  // SEARCH FILTER
  // ==========================================

  const filteredData = data.filter((item) => {
    const keyword = search.toLowerCase().trim();

    if (!keyword) return true;

    return (
      item.ris_no?.toLowerCase().includes(keyword) ||
      item.status?.toLowerCase().includes(keyword) ||
      item.accountable_officer
        ?.toLowerCase()
        .includes(keyword) ||
      item.action_by?.toLowerCase().includes(keyword)
    );
  });

  // ==========================================
  // PAGINATION
  // ==========================================

  const totalPages = Math.max(
    1,
    Math.ceil(filteredData.length / ROWS_PER_PAGE)
  );

  const paginatedData = filteredData.slice(
    (page - 1) * ROWS_PER_PAGE,
    page * ROWS_PER_PAGE
  );

  const startRecord =
    filteredData.length === 0
      ? 0
      : (page - 1) * ROWS_PER_PAGE + 1;

  const endRecord = Math.min(
    page * ROWS_PER_PAGE,
    filteredData.length
  );

  const goToPage = (nextPage: number) => {
    setPage(Math.max(1, Math.min(totalPages, nextPage)));
  };

  // ==========================================
  // PAGE NUMBERS
  // ==========================================

  const getPageNumbers = () => {
    const pages: number[] = [];

    const start = Math.max(1, page - 2);
    const end = Math.min(totalPages, page + 2);

    for (let i = start; i <= end; i++) {
      pages.push(i);
    }

    return pages;
  };

  // ==========================================
  // RENDER PAGINATION
  // ==========================================

  const renderPagination = () => {
    if (filteredData.length === 0) return null;

    return (
      <div className="flex flex-col gap-3 border-t border-slate-200 bg-[#faf9f5] px-3 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-4">
        {/* RECORD COUNT */}

        <p className="text-xs text-slate-500">
          Showing{" "}
          <span className="font-semibold text-slate-700">
            {startRecord}-{endRecord}
          </span>{" "}
          of{" "}
          <span className="font-semibold text-slate-700">
            {filteredData.length}
          </span>{" "}
          records
        </p>

        {/* PAGE CONTROLS */}

        <div className="flex items-center justify-between gap-2 sm:justify-end">
          <button
            type="button"
            onClick={() => goToPage(page - 1)}
            disabled={page === 1}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <ChevronLeft size={15} />
            Previous
          </button>

          <div className="flex items-center gap-1">
            {page > 3 && (
              <>
                <button
                  type="button"
                  onClick={() => goToPage(1)}
                  className="h-8 min-w-8 rounded-lg px-2 text-xs text-slate-600 hover:bg-slate-200"
                >
                  1
                </button>

                {page > 4 && (
                  <span className="px-1 text-xs text-slate-400">
                    ...
                  </span>
                )}
              </>
            )}

            {getPageNumbers().map((pageNumber) => (
              <button
                key={pageNumber}
                type="button"
                onClick={() => goToPage(pageNumber)}
                className={`h-8 min-w-8 rounded-lg px-2 text-xs font-semibold transition ${
                  page === pageNumber
                    ? "bg-[#173653] text-white"
                    : "text-slate-600 hover:bg-slate-200"
                }`}
              >
                {pageNumber}
              </button>
            ))}

            {page < totalPages - 2 && (
              <>
                {page < totalPages - 3 && (
                  <span className="px-1 text-xs text-slate-400">
                    ...
                  </span>
                )}

                <button
                  type="button"
                  onClick={() => goToPage(totalPages)}
                  className="h-8 min-w-8 rounded-lg px-2 text-xs text-slate-600 hover:bg-slate-200"
                >
                  {totalPages}
                </button>
              </>
            )}
          </div>

          <button
            type="button"
            onClick={() => goToPage(page + 1)}
            disabled={page >= totalPages}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
          >
            Next
            <ChevronRight size={15} />
          </button>
        </div>
      </div>
    );
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/50 p-2 backdrop-blur-[2px] sm:p-4"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="ris-history-title"
        className="flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl"
      >
        {/* HEADER */}

        <div className="flex items-center justify-between gap-3 border-b border-slate-200 bg-[#173653] px-4 py-4 text-white sm:px-5">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-white/10">
              <History size={20} />
            </div>

            <div className="min-w-0">
              <h2
                id="ris-history-title"
                className="text-base font-semibold"
              >
                RIS History
              </h2>

              <p className="text-xs text-blue-100">
                Latest RIS approval and transaction activities
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="shrink-0 rounded-lg p-2 text-white/80 transition hover:bg-white/10 hover:text-white"
            aria-label="Close history modal"
          >
            <X size={21} />
          </button>
        </div>

        {/* FILTERS */}

        <div className="flex flex-col gap-3 border-b border-slate-200 p-3 sm:flex-row sm:items-center sm:justify-between sm:p-4">
          <div>
            <p className="text-sm font-semibold text-slate-800">
              Transaction Records
            </p>

            <p className="text-xs text-slate-500">
              {filteredData.length} record(s) found
            </p>
          </div>

          <div className="flex min-w-0 flex-col gap-2 sm:flex-row">
            <div className="relative min-w-0 flex-1 sm:w-64">
              <Search
                size={16}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
              />

              <input
                type="text"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Search RIS, officer, status..."
                className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
              />
            </div>

            <button
              type="button"
              onClick={loadHistory}
              disabled={loading}
              className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
            >
              <RefreshCw
                size={15}
                className={loading ? "animate-spin" : ""}
              />
              Refresh
            </button>
          </div>
        </div>

        {/* CONTENT */}

        <div className="min-h-0 flex-1 overflow-y-auto">
          {loading && (
            <div className="flex items-center justify-center gap-2 py-16 text-sm text-slate-500">
              <RefreshCw size={18} className="animate-spin" />
              Loading RIS history...
            </div>
          )}

          {!loading && error && (
            <div className="flex flex-col items-center justify-center gap-2 px-4 py-16 text-center">
              <AlertCircle size={28} className="text-red-500" />

              <p className="text-sm font-medium text-red-600">
                {error}
              </p>

              <button
                type="button"
                onClick={loadHistory}
                className="mt-2 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
              >
                Try Again
              </button>
            </div>
          )}

          {!loading && !error && filteredData.length === 0 && (
            <div className="flex flex-col items-center justify-center gap-2 py-16 text-center">
              <History size={32} className="text-slate-300" />

              <p className="text-sm font-semibold text-slate-700">
                No history records found
              </p>

              <p className="text-xs text-slate-500">
                {search
                  ? "Try another search term."
                  : "There are no RIS activities to display."}
              </p>
            </div>
          )}

          {!loading && !error && filteredData.length > 0 && (
            <>
              {/* DESKTOP TABLE */}

              <div className="hidden md:block">
                <table className="w-full table-fixed border-collapse text-sm">
                  <thead className="sticky top-0 z-10 bg-slate-100">
                    <tr className="text-left text-xs font-semibold text-slate-600">
                      <th className="w-[17%] px-4 py-3">
                        RIS NUMBER
                      </th>

                      <th className="w-[15%] px-4 py-3">
                        STATUS
                      </th>

                      <th className="w-[24%] px-4 py-3">
                        ACCOUNTABLE OFFICER
                      </th>

                      <th className="w-[22%] px-4 py-3">
                        ACTION BY
                      </th>

                      <th className="w-[22%] px-4 py-3">
                        ACTION DATE
                      </th>
                    </tr>
                  </thead>

                  <tbody>
                    {paginatedData.map((item) => (
                      <tr
                        key={item.id}
                        className="border-b border-slate-100 transition hover:bg-slate-50"
                      >
                        <td className="break-words px-4 py-3 font-semibold text-slate-800">
                          {item.ris_no}
                        </td>

                        <td className="px-4 py-3">
                          <span
                            className={`inline-flex items-center gap-1 rounded-full border px-2 py-1 text-[11px] font-semibold ${getStatusStyle(item.status)}`}
                          >
                            {getStatusIcon(item.status)}
                            {item.status}
                          </span>
                        </td>

                        <td className="break-words px-4 py-3 text-slate-700">
                          {item.accountable_officer || "-"}
                        </td>

                        <td className="break-words px-4 py-3 text-slate-700">
                          {item.action_by || "-"}
                        </td>

                        <td className="px-4 py-3 text-slate-600">
                          {formatDate(item.action_date)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* MOBILE CARDS */}

              <div className="space-y-2 p-3 md:hidden">
                {paginatedData.map((item) => (
                  <div
                    key={item.id}
                    className="rounded-lg border border-slate-200 bg-white p-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <FileText
                            size={15}
                            className="shrink-0 text-blue-600"
                          />

                          <p className="break-all text-sm font-bold text-slate-800">
                            {item.ris_no}
                          </p>
                        </div>
                      </div>

                      <span
                        className={`inline-flex shrink-0 items-center gap-1 rounded-full border px-2 py-1 text-[10px] font-semibold ${getStatusStyle(item.status)}`}
                      >
                        {getStatusIcon(item.status)}
                        {item.status}
                      </span>
                    </div>

                    <div className="mt-3 space-y-2 border-t border-slate-100 pt-3">
                      <div className="flex items-start gap-2">
                        <User
                          size={14}
                          className="mt-0.5 shrink-0 text-slate-400"
                        />

                        <div className="min-w-0">
                          <p className="text-[10px] uppercase text-slate-400">
                            Accountable Officer
                          </p>

                          <p className="break-words text-xs font-medium text-slate-700">
                            {item.accountable_officer || "-"}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-start gap-2">
                        <User
                          size={14}
                          className="mt-0.5 shrink-0 text-slate-400"
                        />

                        <div className="min-w-0">
                          <p className="text-[10px] uppercase text-slate-400">
                            Action By
                          </p>

                          <p className="break-words text-xs font-medium text-slate-700">
                            {item.action_by || "-"}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-start gap-2">
                        <Calendar
                          size={14}
                          className="mt-0.5 shrink-0 text-slate-400"
                        />

                        <div className="min-w-0">
                          <p className="text-[10px] uppercase text-slate-400">
                            Action Date
                          </p>

                          <p className="text-xs text-slate-700">
                            {formatDate(item.action_date)}
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>

        {/* PAGINATION */}

        {!loading && !error && renderPagination()}

        {/* FOOTER */}

        <div className="flex items-center justify-end border-t border-slate-200 bg-white px-4 py-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-[#173653] px-5 py-2 text-sm font-medium text-white transition hover:bg-[#214b70]"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
