
"use client";

import { Fragment, useCallback, useEffect, useState } from "react";
import axios from "axios";
import Swal from "sweetalert2";
import {
  RefreshCw,
  ChevronDown,
  ChevronRight,
  FileText,
  Calendar,
  User,
  Package,
  CheckCircle2,
  CheckSquare,
  Square,
  AlertCircle,
} from "lucide-react";

interface AccountableForm {
  id: string;
  form_code: string;
  form_name: string;
  description?: string;
  quantity: number;
  remarks?: string;
  is_serialized?: boolean;
}

interface AvailableRIS {
  id: string;
  ris_no: string;
  request_date: string;
  status: string;
  accountable_officer: string;
  total_forms: number;
  total_quantity: number;
  forms: AccountableForm[];
}

interface Props {
  onApproved?: () => void;
}

export default function AvailableRISTable({ onApproved }: Props) {
  const [data, setData] = useState<AvailableRIS[]>([]);
  const [loading, setLoading] = useState(true);
  const [approving, setApproving] = useState(false);
  const [expandedRows, setExpandedRows] = useState<string[]>([]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [page, setPage] = useState(1);

  const ROWS_PER_PAGE = 5;

  // ==========================================
  // FETCH AVAILABLE RIS
  // ==========================================

  const fetchRequests = useCallback(async () => {
    try {
      setLoading(true);

      const response = await axios.get(
        "/api/ris-approval/available-ris"
      );

      if (!response.data?.success) {
        throw new Error(
          response.data?.message || "Unable to retrieve requests."
        );
      }

      setData(response.data.data ?? []);
      setSelectedIds([]);
      setExpandedRows([]);
      setPage(1);
    } catch (error: any) {
      console.error("Available RIS Fetch Error:", error);

      Swal.fire({
        icon: "error",
        title: "Unable to Load Requests",
        text:
          error.response?.data?.message ||
          error.message ||
          "Something went wrong while retrieving available RIS requests.",
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchRequests();
  }, [fetchRequests]);

  // ==========================================
  // PAGINATION
  // ==========================================

  const totalPages = Math.max(
    1,
    Math.ceil(data.length / ROWS_PER_PAGE)
  );

  const paginatedData = data.slice(
    (page - 1) * ROWS_PER_PAGE,
    page * ROWS_PER_PAGE
  );

  const startItem =
    data.length === 0
      ? 0
      : (page - 1) * ROWS_PER_PAGE + 1;

  const endItem = Math.min(
    page * ROWS_PER_PAGE,
    data.length
  );

  const goToPage = (nextPage: number) => {
    setPage(Math.max(1, Math.min(totalPages, nextPage)));
    setExpandedRows([]);
  };

  // ==========================================
  // EXPAND / COLLAPSE
  // ==========================================

  const toggleExpand = (id: string) => {
    setExpandedRows((previous) =>
      previous.includes(id)
        ? previous.filter((item) => item !== id)
        : [...previous, id]
    );
  };

  const currentPageIds = paginatedData.map((item) => item.id);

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
  // SELECT REQUESTS
  // ==========================================

  const toggleSelect = (id: string) => {
    setSelectedIds((previous) =>
      previous.includes(id)
        ? previous.filter((item) => item !== id)
        : [...previous, id]
    );
  };

  const allSelected =
    data.length > 0 && selectedIds.length === data.length;

  const toggleSelectAll = () => {
    setSelectedIds(
      allSelected ? [] : data.map((item) => item.id)
    );
  };

  // ==========================================
  // APPROVE SELECTED REQUESTS
  // ==========================================

  const handleApprove = async () => {
    if (selectedIds.length === 0) {
      await Swal.fire({
        icon: "warning",
        title: "No Requests Selected",
        text: "Please select at least one RIS request.",
      });
      return;
    }

    const confirmation = await Swal.fire({
      icon: "question",
      title: "Approve Selected Requests?",
      text: `You are about to approve ${selectedIds.length} RIS request(s).`,
      showCancelButton: true,
      confirmButtonText: "Yes, Approve",
      cancelButtonText: "Cancel",
      confirmButtonColor: "#16a34a",
    });

    if (!confirmation.isConfirmed) return;

    try {
      setApproving(true);

      const response = await axios.patch(
        "/api/ris/approval/approve",
        {
          ids: selectedIds,
        }
      );

      if (!response.data?.success) {
        throw new Error(
          response.data?.message ||
            "Unable to approve selected requests."
        );
      }

      await Swal.fire({
        icon: "success",
        title: "Requests Approved",
        text: `${selectedIds.length} RIS request(s) successfully approved.`,
        timer: 1800,
        showConfirmButton: false,
      });

      setSelectedIds([]);

      await fetchRequests();

      onApproved?.();
    } catch (error: any) {
      console.error("Approve RIS Error:", error);

      Swal.fire({
        icon: "error",
        title: "Approval Failed",
        text:
          error.response?.data?.message ||
          error.message ||
          "Unable to approve selected RIS requests.",
      });
    } finally {
      setApproving(false);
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
                  <p className="mt-1 break-words text-xs text-slate-500">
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

              <span className="break-words text-xs text-slate-500">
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
    <div className="w-full min-w-0 space-y-5">
      

      {/* MAIN CONTAINER */}
      <div className="w-full min-w-0 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        {/* HEADER AND ACTIONS */}
        <div className="flex flex-col gap-3 border-b border-slate-200 p-3 sm:p-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="font-semibold text-slate-800">
              Pending Requests
            </h2>

            <p className="mt-1 text-xs text-slate-500">
              {data.length} pending request(s)
              {selectedIds.length > 0 &&
                ` · ${selectedIds.length} selected`}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={toggleSelectAll}
              disabled={loading || data.length === 0 || approving}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-600 transition hover:bg-slate-50 disabled:opacity-40"
            >
              {allSelected ? (
                <CheckSquare size={15} className="text-blue-600" />
              ) : (
                <Square size={15} />
              )}

              {allSelected ? "Deselect All" : "Select All"}
            </button>

            <button
              type="button"
              onClick={fetchRequests}
              disabled={loading || approving}
              title="Refresh requests"
              className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-600 transition hover:bg-slate-50 disabled:opacity-50"
            >
              <RefreshCw
                size={15}
                className={loading ? "animate-spin" : ""}
              />
              <span>Refresh</span>
            </button>

            <button
              type="button"
              onClick={handleApprove}
              disabled={
                selectedIds.length === 0 ||
                approving ||
                loading
              }
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-slate-300"
            >
              <CheckCircle2 size={15} />

              {approving
                ? "Approving..."
                : `Approve (${selectedIds.length})`}
            </button>
          </div>
        </div>

        {/* LOADING */}
        {loading && (
          <div className="flex items-center justify-center gap-2 py-12 text-sm text-slate-500">
            <RefreshCw size={17} className="animate-spin" />
            Loading pending RIS requests...
          </div>
        )}

        {/* EMPTY */}
        {!loading && data.length === 0 && (
          <div className="py-12 text-center">
            <AlertCircle className="mx-auto mb-3 h-8 w-8 text-slate-300" />

            <p className="text-sm font-semibold text-slate-700">
              No pending requests
            </p>

            <p className="mt-1 text-xs text-slate-500">
              All RIS requests have been processed.
            </p>
          </div>
        )}

        {!loading && data.length > 0 && (
          <>
            {/* ================================== */}
            {/* DESKTOP / TABLET TABLE */}
            {/* ================================== */}

            <div className="hidden w-full md:block">
              <table className="w-full table-fixed border-collapse text-xs">
                <thead>
                  <tr className="bg-[#173653] text-white">
                    <th className="w-[4%] px-1 py-3 text-center"></th>
                    <th className="w-[4%] px-1 py-3"></th>
                    <th className="w-[15%] px-2 py-3 text-left font-semibold">
                      RIS NUMBER
                    </th>
                    <th className="w-[13%] px-2 py-3 text-left font-semibold">
                      REQUEST DATE
                    </th>
                    <th className="w-[29%] px-2 py-3 text-left font-semibold">
                      ACCOUNTABLE OFFICER
                    </th>
                    <th className="w-[9%] px-1 py-3 text-center font-semibold">
                      FORMS
                    </th>
                    <th className="w-[11%] px-1 py-3 text-center font-semibold">
                      QUANTITY
                    </th>
                    <th className="w-[15%] px-2 py-3 text-center font-semibold">
                      STATUS
                    </th>
                  </tr>
                </thead>

                <tbody>
                  {paginatedData.map((item) => {
                    const expanded = expandedRows.includes(item.id);
                    const selected = selectedIds.includes(item.id);

                    const forms = Array.isArray(item.forms)
                      ? item.forms
                      : [];

                    return (
                      <Fragment key={item.id}>
                        {/* CLICKABLE DESKTOP ROW */}
                        <tr
                          onClick={() => toggleExpand(item.id)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter" || e.key === " ") {
                              e.preventDefault();
                              toggleExpand(item.id);
                            }
                          }}
                          tabIndex={0}
                          aria-expanded={expanded}
                          className={`cursor-pointer border-b border-slate-200 outline-none transition focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-500 ${
                            selected
                              ? "bg-blue-50/60 hover:bg-blue-100/60"
                              : expanded
                                ? "bg-[#f4f3ed] hover:bg-[#eeede5]"
                                : "bg-white hover:bg-slate-50"
                          }`}
                        >
                          {/* CHECKBOX */}
                          <td className="px-1 py-3 text-center">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                toggleSelect(item.id);
                              }}
                              disabled={approving}
                              aria-label={`Select ${item.ris_no}`}
                              className="inline-flex text-slate-400 transition hover:text-blue-600 disabled:opacity-50"
                            >
                              {selected ? (
                                <CheckSquare
                                  size={17}
                                  className="text-blue-600"
                                />
                              ) : (
                                <Square size={17} />
                              )}
                            </button>
                          </td>

                          {/* EXPAND ARROW */}
                          <td className="px-1 py-3 text-center">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                toggleExpand(item.id);
                              }}
                              aria-expanded={expanded}
                              aria-label={
                                expanded
                                  ? "Collapse row"
                                  : "Expand row"
                              }
                              className="inline-flex text-slate-500 transition hover:text-blue-700"
                            >
                              {expanded ? (
                                <ChevronDown size={16} />
                              ) : (
                                <ChevronRight size={16} />
                              )}
                            </button>
                          </td>

                          <td className="break-words px-2 py-3 font-semibold text-slate-800">
                            {item.ris_no}
                          </td>

                          <td className="whitespace-nowrap px-2 py-3 text-slate-600">
                            {formatDate(item.request_date)}
                          </td>

                          <td
                            className="break-words px-2 py-3 text-slate-700"
                            title={item.accountable_officer || "-"}
                          >
                            {item.accountable_officer || "-"}
                          </td>

                          <td className="px-1 py-3 text-center">
                            {item.total_forms ?? forms.length}
                          </td>

                          <td className="px-1 py-3 text-center font-semibold text-slate-800">
                            {Number(item.total_quantity ?? 0).toLocaleString("en-PH")}
                          </td>

                          <td className="px-2 py-3 text-center">
                            <span className="inline-flex whitespace-nowrap rounded-full bg-amber-50 px-2 py-1 text-[10px] font-semibold text-amber-700">
                              Pending
                            </span>
                          </td>
                        </tr>

                        {/* EXPANDED DESKTOP CONTENT */}
                        {expanded && (
                          <tr className="border-b border-slate-200">
                            <td colSpan={8} className="p-0">
                              <div className="w-full bg-white">
                                {/* REQUEST DETAILS */}
                                <div className="grid grid-cols-1 gap-3 border-b bg-[#faf9f5] px-4 py-4 sm:grid-cols-3 sm:gap-4 sm:px-6">
                                  <div className="min-w-0">
                                    <p className="text-xs text-slate-500">
                                      RIS Number
                                    </p>

                                    <p className="mt-1 break-words font-medium text-slate-800">
                                      {item.ris_no}
                                    </p>
                                  </div>

                                  <div className="min-w-0">
                                    <p className="text-xs text-slate-500">
                                      Accountable Officer
                                    </p>

                                    <p className="mt-1 break-words font-medium text-slate-800">
                                      {item.accountable_officer || "-"}
                                    </p>
                                  </div>

                                  <div className="min-w-0">
                                    <p className="text-xs text-slate-500">
                                      Request Date
                                    </p>

                                    <p className="mt-1 font-medium text-slate-800">
                                      {formatDate(item.request_date)}
                                    </p>
                                  </div>
                                </div>

                                {/* ACCOUNTABLE FORMS */}
                                <div className="min-w-0 p-3 sm:p-4 sm:px-6">
                                  <div className="mb-3 flex items-center justify-between gap-2">
                                    <h3 className="text-sm font-semibold text-slate-800">
                                      Requested Accountable Forms
                                    </h3>

                                    <span className="whitespace-nowrap text-xs text-slate-500">
                                      {forms.length} form(s)
                                    </span>
                                  </div>

                                  <table className="w-full table-fixed border-collapse text-xs">
                                    <thead>
                                      <tr className="bg-slate-50 text-left text-slate-500">
                                        <th className="w-[15%] break-words px-2 py-3">
                                          FORM CODE
                                        </th>

                                        <th className="w-[35%] break-words px-2 py-3">
                                          ACCOUNTABLE FORM
                                        </th>

                                        <th className="w-[12%] px-1 py-3 text-center">
                                          QUANTITY
                                        </th>

                                        <th className="w-[13%] break-words px-2 py-3">
                                          SERIALIZED
                                        </th>

                                        <th className="w-[25%] break-words px-2 py-3">
                                          REMARKS
                                        </th>
                                      </tr>
                                    </thead>

                                    <tbody>
                                      {forms.length === 0 ? (
                                        <tr>
                                          <td
                                            colSpan={5}
                                            className="px-2 py-6 text-center text-slate-500"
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
                                            <td className="break-words px-2 py-3 font-medium text-slate-800">
                                              {form.form_code}
                                            </td>

                                            <td className="break-words px-2 py-3">
                                              <p className="break-words font-medium text-slate-800">
                                                {form.form_name}
                                              </p>

                                              {form.description && (
                                                <p className="mt-1 break-words text-[11px] text-slate-400">
                                                  {form.description}
                                                </p>
                                              )}
                                            </td>

                                            <td className="px-1 py-3 text-center font-semibold">
                                              {Number(form.quantity ?? 0).toLocaleString("en-PH")}
                                            </td>

                                            <td className="break-words px-2 py-3">
                                              {form.is_serialized ? "Yes" : "No"}
                                            </td>

                                            <td className="break-words px-2 py-3 text-slate-500">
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
                                          className="px-2 py-3 text-right font-semibold"
                                        >
                                          TOTAL QUANTITY
                                        </td>

                                        <td className="px-1 py-3 text-center font-bold">
                                          {Number(item.total_quantity ?? 0).toLocaleString("en-PH")}
                                        </td>

                                        <td colSpan={2}></td>
                                      </tr>
                                    </tfoot>
                                  </table>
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

            {/* ================================== */}
            {/* MOBILE ROWS */}
            {/* ================================== */}

            <div className="space-y-2 p-3 md:hidden">
              {paginatedData.map((item) => {
                const expanded = expandedRows.includes(item.id);
                const selected = selectedIds.includes(item.id);

                const forms = Array.isArray(item.forms)
                  ? item.forms
                  : [];

                return (
                  <div
                    key={item.id}
                    className={`min-w-0 overflow-hidden rounded-lg border transition ${
                      selected
                        ? "border-blue-200 bg-blue-50/40"
                        : "border-slate-200 bg-white"
                    }`}
                  >
                    {/* CLICKABLE MOBILE ROW */}
                    <div
                      role="button"
                      tabIndex={0}
                      aria-expanded={expanded}
                      onClick={() => toggleExpand(item.id)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          toggleExpand(item.id);
                        }
                      }}
                      className={`flex min-w-0 cursor-pointer items-center gap-2 px-3 py-3 outline-none transition focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-500 ${
                        expanded
                          ? "bg-[#f4f3ed]"
                          : "hover:bg-slate-50"
                      }`}
                    >
                      {/* CHECKBOX - DOES NOT EXPAND */}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleSelect(item.id);
                        }}
                        disabled={approving}
                        aria-label={`Select ${item.ris_no}`}
                        className="shrink-0 text-slate-400 hover:text-blue-600"
                      >
                        {selected ? (
                          <CheckSquare
                            size={18}
                            className="text-blue-600"
                          />
                        ) : (
                          <Square size={18} />
                        )}
                      </button>

                      <FileText
                        size={15}
                        className="shrink-0 text-blue-600"
                      />

                      <span className="min-w-0 flex-1 truncate text-sm font-semibold text-slate-800">
                        {item.ris_no}
                      </span>

                      <span className="hidden max-w-[110px] truncate text-xs text-slate-500 sm:block">
                        {item.accountable_officer || "-"}
                      </span>

                      <span className="shrink-0 rounded-full bg-amber-50 px-2 py-1 text-[10px] font-semibold text-amber-700">
                        Pending
                      </span>

                      <span className="shrink-0 text-slate-500">
                        {expanded ? (
                          <ChevronDown size={17} />
                        ) : (
                          <ChevronRight size={17} />
                        )}
                      </span>
                    </div>

                    {/* EXPANDED MOBILE DETAILS */}
                    <div
                      onClick={(e) => e.stopPropagation()}
                      className={
                        expanded
                          ? "min-w-0 border-t border-slate-200 bg-[#faf9f5] p-3"
                          : "hidden"
                      }
                    >
                      <div className="mb-3 grid grid-cols-2 gap-3 rounded-lg border border-slate-200 bg-white p-3">
                        <div className="col-span-2 min-w-0">
                          <p className="text-[10px] uppercase tracking-wide text-slate-400">
                            Accountable Officer
                          </p>

                          <div className="mt-1 flex items-center gap-2 text-sm font-medium text-slate-800">
                            <User
                              size={14}
                              className="shrink-0 text-slate-400"
                            />

                            <span className="break-words">
                              {item.accountable_officer || "-"}
                            </span>
                          </div>
                        </div>

                        <div>
                          <p className="text-[10px] uppercase tracking-wide text-slate-400">
                            Request Date
                          </p>

                          <div className="mt-1 flex items-center gap-1.5 text-xs text-slate-700">
                            <Calendar
                              size={13}
                              className="text-slate-400"
                            />
                            {formatDate(item.request_date)}
                          </div>
                        </div>

                        <div>
                          <p className="text-[10px] uppercase tracking-wide text-slate-400">
                            Accountable Forms
                          </p>

                          <div className="mt-1 flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                            <Package
                              size={13}
                              className="text-slate-400"
                            />
                            {item.total_forms ?? forms.length}
                          </div>
                        </div>

                        <div>
                          <p className="text-[10px] uppercase tracking-wide text-slate-400">
                            Total Quantity
                          </p>

                          <p className="mt-1 text-sm font-bold text-slate-800">
                            {Number(item.total_quantity ?? 0).toLocaleString("en-PH")}
                          </p>
                        </div>
                      </div>

                      <div className="mb-3 flex items-center justify-between gap-2">
                        <h3 className="text-sm font-semibold text-slate-800">
                          Requested Accountable Forms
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
                          {Number(item.total_quantity ?? 0).toLocaleString("en-PH")}
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* ================================== */}
            {/* FOOTER / PAGINATION */}
            {/* ================================== */}

            <div className="flex flex-col gap-3 border-t border-slate-200 bg-[#faf9f5] px-3 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-4">
              <p className="text-xs text-slate-500">
                Showing{" "}
                <span className="font-semibold text-slate-700">
                  {startItem}–{endItem}
                </span>{" "}
                of{" "}
                <span className="font-semibold text-slate-700">
                  {data.length}
                </span>{" "}
                pending requests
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
                    onClick={() => goToPage(page - 1)}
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
                    onClick={() => goToPage(page + 1)}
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
  );
}
