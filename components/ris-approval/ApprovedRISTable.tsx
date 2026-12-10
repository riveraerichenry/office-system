
"use client";

import { Fragment, useCallback, useEffect, useState } from "react";
import axios from "axios";
import {
  Search,
  RefreshCw,
  ChevronDown,
  ChevronRight,
  FileText,
  AlertCircle,
  Calendar,
  User,
  Package,
  History,
} from "lucide-react";

import HistoryTableModal from "./HistoryTableModal";

interface AccountableForm {
  id: string;
  form_code: string;
  form_name: string;
  description?: string;
  quantity: number;
  remarks?: string;
  is_serialized?: boolean;
}

interface ApprovedRIS {
  id: string;
  ris_no: string;
  request_date: string;
  approved_date: string;
  status: string;
  accountable_officer: string;
  approved_by_name?: string;
  total_forms: number;
  total_quantity: number;
  forms: AccountableForm[];
}

export default function ApprovedRISTable() {
  const [data, setData] = useState<ApprovedRIS[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");

  const [yearFilter, setYearFilter] = useState(
    new Date().getFullYear().toString()
  );

  const [expandedRows, setExpandedRows] = useState<string[]>([]);
  const [error, setError] = useState("");
  const [page, setPage] = useState(1);
  const [historyOpen, setHistoryOpen] = useState(false);

  const ROWS_PER_PAGE = 10;

  // ==========================================
  // FETCH APPROVED RIS
  // ==========================================

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const response = await axios.get(
        "/api/ris-approval/approved-ris",
        {
          params: {
            fiscal_year: yearFilter,
            search: search.trim(),
          },
        }
      );

      setData(
        Array.isArray(response.data?.data)
          ? response.data.data
          : []
      );
    } catch (err: any) {
      console.error("Approved RIS API Error:", err);

      setData([]);

      setError(
        err.response?.data?.message ??
          "Unable to load approved RIS requests."
      );
    } finally {
      setLoading(false);
    }
  }, [yearFilter, search]);

  useEffect(() => {
    const timeout = setTimeout(() => {
      loadData();
    }, 300);

    return () => clearTimeout(timeout);
  }, [loadData]);

  // ==========================================
  // RESET PAGINATION
  // ==========================================

  useEffect(() => {
    setPage(1);
    setExpandedRows([]);
  }, [search, yearFilter]);

  // ==========================================
  // EXPAND / COLLAPSE
  // ==========================================

  const toggleRow = (id: string) => {
    setExpandedRows((previous) =>
      previous.includes(id)
        ? previous.filter((item) => item !== id)
        : [...previous, id]
    );
  };

  const paginated = data.slice(
    (page - 1) * ROWS_PER_PAGE,
    page * ROWS_PER_PAGE
  );

  const currentPageIds = paginated.map((row) => row.id);

  const allExpanded =
    currentPageIds.length > 0 &&
    currentPageIds.every((id) => expandedRows.includes(id));

  const expandAll = () => {
    if (allExpanded) {
      setExpandedRows((previous) =>
        previous.filter((id) => !currentPageIds.includes(id))
      );
    } else {
      setExpandedRows((previous) =>
        Array.from(new Set([...previous, ...currentPageIds]))
      );
    }
  };

  // ==========================================
  // FORMAT DATE
  // ==========================================

  const formatDate = (value?: string) => {
    if (!value) return "-";

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) return value;

    return date.toLocaleDateString("en-PH", {
      year: "numeric",
      month: "short",
      day: "2-digit",
    });
  };

  // ==========================================
  // PAGINATION
  // ==========================================

  const totalPages = Math.max(
    1,
    Math.ceil(data.length / ROWS_PER_PAGE)
  );

  // ==========================================
  // MOBILE ACCOUNTABLE FORMS
  // ==========================================

  const renderMobileForms = (forms: AccountableForm[]) => {
    if (!forms.length) {
      return (
        <p className="py-4 text-center text-sm text-slate-500">
          No accountable forms found.
        </p>
      );
    }

    return (
      <div className="space-y-2">
        {forms.map((form) => (
          <div
            key={form.id}
            className="rounded-lg border border-slate-200 bg-white p-3"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold text-blue-700">
                  {form.form_code}
                </p>

                <p className="mt-1 break-words text-sm font-medium text-slate-800">
                  {form.form_name}
                </p>

                {form.description && (
                  <p className="mt-1 text-xs text-slate-500">
                    {form.description}
                  </p>
                )}
              </div>

              <div className="shrink-0 rounded-lg bg-slate-100 px-3 py-2 text-center">
                <p className="text-[10px] uppercase text-slate-500">
                  Quantity
                </p>

                <p className="text-lg font-bold text-slate-800">
                  {Number(form.quantity ?? 0).toLocaleString("en-PH")}
                </p>
              </div>
            </div>

            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2">
              <span className="text-xs text-slate-500">
                Serialized: {form.is_serialized ? "Yes" : "No"}
              </span>

              <span className="text-xs text-slate-500">
                Remarks: {form.remarks || "-"}
              </span>
            </div>
          </div>
        ))}
      </div>
    );
  };

  // ==========================================
  // RENDER
  // ==========================================

  return (
    <>
      <div className="w-full min-w-0 space-y-5">
        <div className="min-w-0 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">

          {/* HEADER AND FILTERS */}

          <div className="flex flex-col gap-3 border-b border-slate-200 p-3 sm:p-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex shrink-0 items-center gap-3">
              <div className="min-w-0">
                <h2 className="whitespace-nowrap text-sm font-semibold text-slate-800">
                  Approved Requests
                </h2>

                <p className="whitespace-nowrap text-xs text-slate-500">
                  {data.length} approved request(s)
                </p>
              </div>
            </div>

            {/* FILTER CONTROLS */}

            <div className="flex min-w-0 flex-1 flex-col gap-2 sm:flex-row sm:items-center lg:max-w-[760px]">

              {/* YEAR FILTER */}

              <select
                value={yearFilter}
                onChange={(e) => setYearFilter(e.target.value)}
                className="w-full shrink-0 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 sm:w-24"
              >
                {Array.from(
                  { length: 5 },
                  (_, index) => new Date().getFullYear() - index
                ).map((year) => (
                  <option key={year} value={String(year)}>
                    {year}
                  </option>
                ))}
              </select>

              {/* SEARCH */}

              <div className="relative min-w-0 flex-1">
                <Search
                  size={16}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                />

                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search RIS or officer..."
                  className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                />
              </div>

              {/* HISTORY BUTTON */}

              <button
                type="button"
                onClick={() => setHistoryOpen(true)}
                className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-sm font-medium text-blue-700 transition hover:bg-blue-100"
              >
                <History size={15} />
                <span>History</span>
              </button>

              {/* REFRESH */}

              <button
                type="button"
                onClick={loadData}
                disabled={loading}
                className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
              >
                <RefreshCw
                  size={15}
                  className={loading ? "animate-spin" : ""}
                />
                <span>Refresh</span>
              </button>
            </div>
          </div>

          {/* LOADING */}

          {loading && (
            <div className="flex items-center justify-center gap-2 py-12 text-sm text-slate-500">
              <RefreshCw size={17} className="animate-spin" />
              Loading approved RIS requests...
            </div>
          )}

          {/* ERROR */}

          {!loading && error && (
            <div className="flex items-center justify-center gap-2 px-4 py-10 text-center text-sm text-red-600">
              <AlertCircle size={18} />
              {error}
            </div>
          )}

          {/* EMPTY */}

          {!loading && !error && data.length === 0 && (
            <div className="py-12 text-center text-sm text-slate-500">
              No approved RIS requests found.
            </div>
          )}

          {!loading && !error && data.length > 0 && (
            <>
              {/* DESKTOP TABLE */}

              <div className="hidden overflow-x-auto md:block">
                <table className="w-full min-w-[850px] border-collapse text-sm">
                  <thead>
                    <tr className="bg-[#173653] text-white">
                      <th className="w-10 px-4 py-3"></th>

                      <th className="px-4 py-3 text-left font-semibold">
                        RIS NUMBER
                      </th>

                      <th className="px-4 py-3 text-left font-semibold">
                        REQUEST DATE
                      </th>

                      <th className="px-4 py-3 text-left font-semibold">
                        ACCOUNTABLE OFFICER
                      </th>

                      <th className="px-4 py-3 text-center font-semibold">
                        FORMS
                      </th>

                      <th className="px-4 py-3 text-center font-semibold">
                        QUANTITY
                      </th>

                      <th className="px-4 py-3 text-left font-semibold">
                        APPROVED DATE
                      </th>
                    </tr>
                  </thead>

                  <tbody>
                    {paginated.map((row) => {
                      const isExpanded = expandedRows.includes(row.id);

                      const forms = Array.isArray(row.forms)
                        ? row.forms
                        : [];

                      return (
                        <Fragment key={row.id}>
                          <tr
                            onClick={() => toggleRow(row.id)}
                            className={`cursor-pointer border-b border-slate-200 transition ${
                              isExpanded
                                ? "bg-[#f4f3ed]"
                                : "bg-white hover:bg-slate-50"
                            }`}
                          >
                            <td className="px-4 py-3 text-slate-600">
                              {isExpanded ? (
                                <ChevronDown size={17} />
                              ) : (
                                <ChevronRight size={17} />
                              )}
                            </td>

                            <td className="px-4 py-3 font-semibold text-slate-800">
                              {row.ris_no}
                            </td>

                            <td className="px-4 py-3 text-slate-600">
                              {formatDate(row.request_date)}
                            </td>

                            <td className="px-4 py-3 text-slate-700">
                              {row.accountable_officer ?? "-"}
                            </td>

                            <td className="px-4 py-3 text-center">
                              {row.total_forms ?? forms.length}
                            </td>

                            <td className="px-4 py-3 text-center font-semibold">
                              {Number(row.total_quantity ?? 0).toLocaleString("en-PH")}
                            </td>

                            <td className="px-4 py-3 text-slate-600">
                              {formatDate(row.approved_date)}
                            </td>
                          </tr>

                          {/* EXPANDED DETAILS */}

                          {isExpanded && (
                            <tr className="border-b border-slate-200">
                              <td colSpan={7} className="p-0">
                                <div className="bg-white">

                                  {/* REQUEST DETAILS */}

                                  <div className="grid grid-cols-3 gap-4 border-b bg-[#faf9f5] px-6 py-4">
                                    <div>
                                      <p className="text-xs text-slate-500">
                                        RIS Number
                                      </p>

                                      <p className="mt-1 font-medium text-slate-800">
                                        {row.ris_no}
                                      </p>
                                    </div>

                                    <div>
                                      <p className="text-xs text-slate-500">
                                        Accountable Officer
                                      </p>

                                      <p className="mt-1 font-medium text-slate-800">
                                        {row.accountable_officer ?? "-"}
                                      </p>
                                    </div>

                                    <div>
                                      <p className="text-xs text-slate-500">
                                        Approved By
                                      </p>

                                      <p className="mt-1 font-medium text-slate-800">
                                        {row.approved_by_name ?? "-"}
                                      </p>
                                    </div>
                                  </div>

                                  {/* ACCOUNTABLE FORMS */}

                                  <div className="p-4 sm:px-6">
                                    <h3 className="mb-3 text-sm font-semibold text-slate-800">
                                      Accountable Forms
                                    </h3>

                                    <div className="overflow-x-auto">
                                      <table className="w-full min-w-[600px] text-sm">
                                        <thead>
                                          <tr className="bg-slate-50 text-left text-xs text-slate-500">
                                            <th className="px-4 py-3">
                                              FORM CODE
                                            </th>

                                            <th className="px-4 py-3">
                                              ACCOUNTABLE FORM
                                            </th>

                                            <th className="px-4 py-3 text-center">
                                              QUANTITY
                                            </th>

                                            <th className="px-4 py-3">
                                              SERIALIZED
                                            </th>

                                            <th className="px-4 py-3">
                                              REMARKS
                                            </th>
                                          </tr>
                                        </thead>

                                        <tbody>
                                          {forms.length === 0 ? (
                                            <tr>
                                              <td
                                                colSpan={5}
                                                className="px-4 py-6 text-center text-slate-500"
                                              >
                                                No accountable forms found.
                                              </td>
                                            </tr>
                                          ) : (
                                            forms.map((form) => (
                                              <tr
                                                key={form.id}
                                                className="border-b border-slate-100 hover:bg-slate-50"
                                              >
                                                <td className="px-4 py-3 font-medium">
                                                  {form.form_code}
                                                </td>

                                                <td className="px-4 py-3">
                                                  <p className="font-medium text-slate-800">
                                                    {form.form_name}
                                                  </p>

                                                  {form.description && (
                                                    <p className="mt-1 text-xs text-slate-400">
                                                      {form.description}
                                                    </p>
                                                  )}
                                                </td>

                                                <td className="px-4 py-3 text-center font-semibold">
                                                  {Number(form.quantity ?? 0).toLocaleString("en-PH")}
                                                </td>

                                                <td className="px-4 py-3">
                                                  {form.is_serialized ? "Yes" : "No"}
                                                </td>

                                                <td className="px-4 py-3 text-slate-500">
                                                  {form.remarks || "-"}
                                                </td>
                                              </tr>
                                            ))
                                          )}
                                        </tbody>

                                        <tfoot>
                                          <tr className="border-t-2 bg-[#faf9f5]">
                                            <td
                                              colSpan={2}
                                              className="px-4 py-3 text-right font-semibold"
                                            >
                                              TOTAL QUANTITY
                                            </td>

                                            <td className="px-4 py-3 text-center font-bold">
                                              {Number(row.total_quantity ?? 0).toLocaleString("en-PH")}
                                            </td>

                                            <td colSpan={2}></td>
                                          </tr>
                                        </tfoot>
                                      </table>
                                    </div>
                                  </div>
                                </div>
                              </td>
                            </tr>
                          )}
                        </Fragment>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* MOBILE CARD LAYOUT */}

              <div className="space-y-3 p-3 md:hidden">
                {paginated.map((row) => {
                  const isExpanded = expandedRows.includes(row.id);

                  const forms = Array.isArray(row.forms)
                    ? row.forms
                    : [];

                  return (
                    <div
                      key={row.id}
                      className="overflow-hidden rounded-xl border border-slate-200 bg-white"
                    >
                      {/* MOBILE HEADER */}

                      <button
                        type="button"
                        onClick={() => toggleRow(row.id)}
                        aria-expanded={isExpanded}
                        className="w-full p-3 text-left transition hover:bg-slate-50 active:bg-slate-100"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2">
                              <FileText
                                size={16}
                                className="shrink-0 text-blue-600"
                              />

                              <span className="break-all text-sm font-bold text-slate-800">
                                {row.ris_no}
                              </span>
                            </div>

                            <div className="mt-2 flex items-center gap-2 text-xs text-slate-500">
                              <User size={13} className="shrink-0" />

                              <span className="break-words">
                                {row.accountable_officer ?? "-"}
                              </span>
                            </div>
                          </div>

                          <div className="flex shrink-0 items-center gap-2">
                            <span className="rounded-full bg-green-50 px-2 py-1 text-[10px] font-semibold text-green-700">
                              Approved
                            </span>

                            <span className="text-slate-500">
                              {isExpanded ? (
                                <ChevronDown size={18} />
                              ) : (
                                <ChevronRight size={18} />
                              )}
                            </span>
                          </div>
                        </div>

                        {/* MOBILE METADATA */}

                        <div className="mt-3 grid grid-cols-2 gap-3 border-t border-slate-100 pt-3">
                          <div>
                            <p className="text-[10px] uppercase tracking-wide text-slate-400">
                              Request Date
                            </p>

                            <div className="mt-1 flex items-center gap-1.5 text-xs text-slate-700">
                              <Calendar size={13} className="text-slate-400" />
                              {formatDate(row.request_date)}
                            </div>
                          </div>

                          <div>
                            <p className="text-[10px] uppercase tracking-wide text-slate-400">
                              Approved Date
                            </p>

                            <div className="mt-1 flex items-center gap-1.5 text-xs text-slate-700">
                              <Calendar size={13} className="text-slate-400" />
                              {formatDate(row.approved_date)}
                            </div>
                          </div>

                          <div>
                            <p className="text-[10px] uppercase tracking-wide text-slate-400">
                              Accountable Forms
                            </p>

                            <div className="mt-1 flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                              <Package size={13} className="text-slate-400" />
                              {row.total_forms ?? forms.length}
                            </div>
                          </div>

                          <div>
                            <p className="text-[10px] uppercase tracking-wide text-slate-400">
                              Total Quantity
                            </p>

                            <p className="mt-1 text-sm font-bold text-slate-800">
                              {Number(row.total_quantity ?? 0).toLocaleString("en-PH")}
                            </p>
                          </div>
                        </div>
                      </button>

                      {/* MOBILE EXPANDED DETAILS */}

                      {isExpanded && (
                        <div className="border-t border-slate-200 bg-[#faf9f5] p-3">
                          <div className="mb-3 grid grid-cols-1 gap-2 rounded-lg border border-slate-200 bg-white p-3">
                            <div>
                              <p className="text-[10px] uppercase text-slate-400">
                                Approved By
                              </p>

                              <p className="mt-1 text-sm font-medium text-slate-800">
                                {row.approved_by_name ?? "-"}
                              </p>
                            </div>
                          </div>

                          <div className="mb-3 flex items-center justify-between gap-2">
                            <h3 className="text-sm font-semibold text-slate-800">
                              Accountable Forms
                            </h3>

                            <span className="text-xs text-slate-500">
                              {forms.length} form(s)
                            </span>
                          </div>

                          {renderMobileForms(forms)}

                          <div className="mt-3 flex items-center justify-between rounded-lg border border-slate-200 bg-white p-3">
                            <span className="text-xs font-semibold text-slate-600">
                              TOTAL QUANTITY
                            </span>

                            <span className="text-base font-bold text-slate-800">
                              {Number(row.total_quantity ?? 0).toLocaleString("en-PH")}
                            </span>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* FOOTER / PAGINATION */}

              <div className="flex flex-col gap-3 border-t border-slate-200 bg-[#faf9f5] px-3 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-4">
                <p className="text-xs text-slate-500">
                  Showing{" "}
                  {(page - 1) * ROWS_PER_PAGE + 1}
                  {" "}to{" "}
                  {Math.min(page * ROWS_PER_PAGE, data.length)}
                  {" "}of {data.length} approved requests
                </p>

                <div className="flex flex-wrap items-center justify-between gap-3 sm:justify-end">
                  <button
                    type="button"
                    onClick={expandAll}
                    className="text-xs font-semibold text-blue-700 hover:text-blue-900"
                  >
                    {allExpanded ? "Collapse All" : "Expand All"}
                  </button>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={page === 1}
                      onClick={() => {
                        setPage((p) => Math.max(1, p - 1));
                        setExpandedRows([]);
                      }}
                      className="rounded-lg border border-slate-300 bg-white p-2 disabled:opacity-40"
                      aria-label="Previous page"
                    >
                      <ChevronRight
                        size={16}
                        className="rotate-180"
                      />
                    </button>

                    <span className="whitespace-nowrap text-xs text-slate-600">
                      Page {page} of {totalPages}
                    </span>

                    <button
                      type="button"
                      disabled={page >= totalPages}
                      onClick={() => {
                        setPage((p) => Math.min(totalPages, p + 1));
                        setExpandedRows([]);
                      }}
                      className="rounded-lg border border-slate-300 bg-white p-2 disabled:opacity-40"
                      aria-label="Next page"
                    >
                      <ChevronRight size={16} />
                    </button>
                  </div>
                </div>
              </div>
            </>
          )}
        </div>
      </div>

      {/* HISTORY MODAL */}

      <HistoryTableModal
        isOpen={historyOpen}
        onClose={() => setHistoryOpen(false)}
      />
    </>
  );
}
