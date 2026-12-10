
"use client";

import {
  Search,
  RefreshCw,
  FileText,
  Calendar,
  User,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";

import { useEffect, useMemo, useState } from "react";

type Props = {
  data: any[];
  loading: boolean;
  selected: any;
  fiscalYears: any[];

  search: string;
  onSearch: (value: string) => void;

  month: string;
  onMonthChange: (value: string) => void;

  fiscalYear: string;
  onFiscalYearChange: (value: string) => void;

  status: string;
  onStatusChange: (value: string) => void;

  onSelect: (row: any) => void;
};

export default function RATTable({
  data,
  loading,
  selected,
  fiscalYears,
  search,
  onSearch,
  month,
  onMonthChange,
  fiscalYear,
  onFiscalYearChange,
  status,
  onStatusChange,
  onSelect,
}: Props) {
  const [page, setPage] = useState(1);

  const ROWS_PER_PAGE = 10;

  useEffect(() => {
    setPage(1);
  }, [search, month, fiscalYear, status]);

  const filtered = useMemo(() => {
    const keyword = search.toLowerCase().trim();

    return data.filter((r) =>
      r.rat_no?.toLowerCase().includes(keyword) ||
      r.ris_no?.toLowerCase().includes(keyword) ||
      r.accountable_officer?.toLowerCase().includes(keyword)
    );
  }, [data, search]);

  const totalPages = Math.max(
    1,
    Math.ceil(filtered.length / ROWS_PER_PAGE)
  );

  const paginated = filtered.slice(
    (page - 1) * ROWS_PER_PAGE,
    page * ROWS_PER_PAGE
  );

  const formatDate = (value?: string) => {
    if (!value) return "-";

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) return "-";

    return date.toLocaleDateString("en-PH", {
      year: "numeric",
      month: "short",
      day: "2-digit",
    });
  };

  const getStatusStyle = (value?: string) => {
    switch (value?.toUpperCase()) {
      case "GENERATED":
        return "bg-blue-100 text-blue-700";

      case "COMPLETED":
        return "bg-green-100 text-green-700";

      case "CANCELLED":
        return "bg-red-100 text-red-700";

      default:
        return "bg-slate-100 text-slate-700";
    }
  };

  return (
    <div className="w-full min-w-0 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">

      {/* HEADER */}
      <div className="flex flex-col gap-3 border-b border-slate-200 p-3 sm:p-4">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-sm font-semibold text-slate-800">
              Requisition and Accountability Tracking
            </h2>

            <p className="text-xs text-slate-500">
              Generated RAT records
            </p>
          </div>

          <span className="shrink-0 rounded-lg bg-blue-100 px-3 py-1 text-sm font-semibold text-blue-700">
            {filtered.length}
          </span>
        </div>

        {/* SEARCH AND FILTERS */}
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-4">

          {/* SEARCH */}
          <div className="relative min-w-0 sm:col-span-2 xl:col-span-1">
            <Search
              size={16}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
            />

            <input
              type="text"
              value={search}
              onChange={(e) => onSearch(e.target.value)}
              placeholder="Search RAT, RIS, Officer..."
              className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
            />
          </div>

          {/* MONTH */}
          <select
            value={month}
            onChange={(e) => onMonthChange(e.target.value)}
            className="w-full min-w-0 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
          >
            <option value="">All Months</option>

            {[
              "January",
              "February",
              "March",
              "April",
              "May",
              "June",
              "July",
              "August",
              "September",
              "October",
              "November",
              "December",
            ].map((m, i) => (
              <option key={i + 1} value={i + 1}>
                {m}
              </option>
            ))}
          </select>

          {/* FISCAL YEAR */}
          <select
            value={fiscalYear}
            onChange={(e) => onFiscalYearChange(e.target.value)}
            className="w-full min-w-0 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
          >
            <option value="">Fiscal Year</option>

            {fiscalYears.map((year: any) => (
              <option
                key={year.fiscal_year}
                value={year.fiscal_year}
              >
                {year.fiscal_year}
              </option>
            ))}
          </select>

          {/* STATUS */}
          <select
            value={status}
            onChange={(e) => onStatusChange(e.target.value)}
            className="w-full min-w-0 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
          >
            <option value="">All Status</option>
            <option value="GENERATED">Generated</option>
            <option value="COMPLETED">Completed</option>
            <option value="CANCELLED">Cancelled</option>
          </select>
        </div>
      </div>

      {/* BODY */}
      <div
        className={
          data.length > 10
            ? "max-h-[650px] min-w-0 overflow-y-auto"
            : "min-w-0"
        }
      >
        {loading ? (
          <div className="flex items-center justify-center gap-2 py-12 text-sm text-slate-500">
            <RefreshCw size={17} className="animate-spin" />
            Loading RAT records...
          </div>
        ) : filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-3 py-12 text-slate-500">
            <FileText size={40} />
            <p className="text-sm">No RAT records found.</p>
            <p className="text-xs">
              No records match the selected filters.
            </p>
          </div>
        ) : (
          <>
            {/* DESKTOP TABLE */}
            <div className="hidden w-full min-w-0 md:block">
              <table className="w-full table-fixed border-collapse text-xs lg:text-sm">
                <colgroup>
                  <col style={{ width: "19%" }} />
                  <col style={{ width: "17%" }} />
                  <col style={{ width: "29%" }} />
                  <col style={{ width: "19%" }} />
                  <col style={{ width: "16%" }} />
                </colgroup>

                <thead>
                  <tr className="bg-[#173653] text-white">
                    <th className="px-2 py-3 text-left font-semibold lg:px-3">
                      RAT NO.
                    </th>

                    <th className="px-2 py-3 text-left font-semibold lg:px-3">
                      RIS NO.
                    </th>

                    <th className="px-2 py-3 text-left font-semibold lg:px-3">
                      ACCOUNTABLE OFFICER
                    </th>

                    <th className="px-2 py-3 text-left font-semibold lg:px-3">
                      GENERATED
                    </th>

                    <th className="px-2 py-3 text-center font-semibold lg:px-3">
                      STATUS
                    </th>
                  </tr>
                </thead>

                <tbody>
                  {paginated.map((row) => (
                    <tr
                      key={row.id}
                      onClick={() => onSelect(row)}
                      className={`cursor-pointer border-b border-slate-200 transition ${
                        selected?.id === row.id
                          ? "bg-blue-50"
                          : "bg-white hover:bg-slate-50"
                      }`}
                    >
                      <td className="break-words px-2 py-3 font-semibold text-blue-700 lg:px-3">
                        {row.rat_no || "-"}
                      </td>

                      <td className="break-words px-2 py-3 text-slate-700 lg:px-3">
                        {row.ris_no || "-"}
                      </td>

                      <td className="break-words px-2 py-3 text-slate-700 lg:px-3">
                        {row.accountable_officer || "-"}
                      </td>

                      <td className="px-2 py-3 text-slate-600 lg:px-3">
                        {formatDate(row.generated_at)}
                      </td>

                      <td className="px-2 py-3 text-center lg:px-3">
                        <span
                          className={`inline-flex max-w-full items-center justify-center rounded-full px-2 py-1 text-[10px] font-semibold sm:text-xs ${getStatusStyle(
                            row.status
                          )}`}
                        >
                          {row.status || "-"}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* MOBILE CARDS */}
            <div className="space-y-3 p-3 md:hidden">
              {paginated.map((row) => (
                <div
                  key={row.id}
                  onClick={() => onSelect(row)}
                  className={`overflow-hidden rounded-xl border transition ${
                    selected?.id === row.id
                      ? "border-blue-400 bg-blue-50"
                      : "border-slate-200 bg-white"
                  }`}
                >
                  {/* MOBILE HEADER */}
                  <div className="flex items-start justify-between gap-3 p-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <FileText
                          size={16}
                          className="shrink-0 text-blue-600"
                        />

                        <span className="break-all text-sm font-bold text-blue-700">
                          {row.rat_no || "-"}
                        </span>
                      </div>

                      <div className="mt-2 flex items-start gap-2 text-xs text-slate-500">
                        <User
                          size={13}
                          className="mt-0.5 shrink-0"
                        />

                        <span className="break-words">
                          {row.accountable_officer || "-"}
                        </span>
                      </div>
                    </div>

                    <span
                      className={`shrink-0 rounded-full px-2 py-1 text-[10px] font-semibold ${getStatusStyle(
                        row.status
                      )}`}
                    >
                      {row.status || "-"}
                    </span>
                  </div>

                  {/* MOBILE DETAILS */}
                  <div className="grid grid-cols-2 gap-3 border-t border-slate-100 px-3 py-3">
                    <div className="min-w-0">
                      <p className="text-[10px] uppercase tracking-wide text-slate-400">
                        RIS Number
                      </p>

                      <p className="mt-1 break-words text-xs font-medium text-slate-700">
                        {row.ris_no || "-"}
                      </p>
                    </div>

                    <div className="min-w-0">
                      <p className="text-[10px] uppercase tracking-wide text-slate-400">
                        Generated
                      </p>

                      <div className="mt-1 flex items-center gap-1.5 text-xs text-slate-700">
                        <Calendar
                          size={13}
                          className="shrink-0 text-slate-400"
                        />

                        {formatDate(row.generated_at)}
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </div>

      {/* FOOTER / PAGINATION */}
      {!loading && filtered.length > 0 && (
        <div className="flex flex-col gap-3 border-t border-slate-200 bg-[#faf9f5] px-3 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-4">
          <p className="text-xs text-slate-500">
            Showing {(page - 1) * ROWS_PER_PAGE + 1} to{" "}
            {Math.min(page * ROWS_PER_PAGE, filtered.length)} of{" "}
            {filtered.length} records
          </p>

          <div className="flex flex-wrap items-center justify-between gap-3 sm:justify-end">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page === 1}
                className="rounded-lg border border-slate-300 bg-white p-2 transition hover:bg-slate-100 disabled:opacity-40"
                aria-label="Previous page"
              >
                <ChevronLeft size={16} />
              </button>

              <span className="whitespace-nowrap text-xs text-slate-600">
                Page {page} of {totalPages}
              </span>

              <button
                type="button"
                onClick={() =>
                  setPage((p) => Math.min(totalPages, p + 1))
                }
                disabled={page >= totalPages}
                className="rounded-lg border border-slate-300 bg-white p-2 transition hover:bg-slate-100 disabled:opacity-40"
                aria-label="Next page"
              >
                <ChevronRight size={16} />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
