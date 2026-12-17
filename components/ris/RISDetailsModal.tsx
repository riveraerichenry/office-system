
"use client";

import { useEffect, useMemo, useState } from "react";
import axios from "axios";

import {
  X,
  Search,
  Package,
  Calendar,
  ClipboardList,
  FileText,
} from "lucide-react";

type Props = {
  open: boolean;
  request: any;
  onClose: () => void;
};

const ROWS_PER_PAGE = 10;

export default function RISDetailsModal({
  open,
  request,
  onClose,
}: Props) {
  const [loading, setLoading] = useState(false);

  const [details, setDetails] = useState<any>(null);
  const [items, setItems] = useState<any[]>([]);

  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);

  useEffect(() => {
    if (!open || !request?.id) return;

    loadDetails();
  }, [open, request?.id]);

  useEffect(() => {
    setPage(1);
  }, [search]);

  async function loadDetails() {
    try {
      setLoading(true);
      setDetails(null);
      setItems([]);

      const res = await axios.get(`/api/ris/${request.id}`);

      if (res.data.success) {
        setDetails(res.data.data);
        setItems(res.data.data.items ?? []);
      }
    } catch (err) {
      console.error("LOAD RIS DETAILS ERROR:", err);
    } finally {
      setLoading(false);
    }
  }

  const filtered = useMemo(() => {
    const keyword = search.toLowerCase();

    return items.filter((item) => {
      const formMatch =
        item.form_code?.toLowerCase().includes(keyword) ||
        item.form_name?.toLowerCase().includes(keyword);

      const bookletMatch = (item.booklets ?? []).some(
        (booklet: any) =>
          booklet.booklet_no?.toLowerCase().includes(keyword) ||
          booklet.rat_no?.toLowerCase().includes(keyword) ||
          String(booklet.series_from ?? "").includes(keyword) ||
          String(booklet.series_to ?? "").includes(keyword)
      );

      return formMatch || bookletMatch;
    });
  }, [items, search]);

  const totalPages = Math.ceil(
    filtered.length / ROWS_PER_PAGE
  );

  const paginated = filtered.slice(
    (page - 1) * ROWS_PER_PAGE,
    page * ROWS_PER_PAGE
  );

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">

      <div className="flex h-[90vh] w-full max-w-7xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">

        {/* HEADER */}
        <div className="flex items-center justify-between border-b bg-gradient-to-r from-blue-700 to-blue-600 px-6 py-4 text-white">

          <div>
            <h2 className="text-xl font-bold">
              Request & Issue Slip
            </h2>

            <p className="mt-1 text-sm text-blue-100">
              {details?.ris_no ?? request?.ris_no ?? "-"}
            </p>
          </div>

          <div className="flex items-center gap-4">

            <StatusBadge status={details?.status} />

            <button
              onClick={onClose}
              className="rounded-lg p-2 transition hover:bg-white/10"
            >
              <X size={22} />
            </button>

          </div>
        </div>

        {/* BODY */}
        <div className="grid flex-1 grid-cols-12 gap-5 overflow-hidden p-5">

          {/* LEFT - REQUESTED FORMS */}
          <div className="col-span-8 flex flex-col overflow-hidden rounded-xl border">

            <div className="border-b bg-slate-50 p-4">

              <div className="flex items-center justify-between">

                <div className="flex items-center gap-2">
                  <Package className="text-blue-600" size={20} />

                  <h3 className="font-semibold">
                    Accountable Forms & Issued Booklets
                  </h3>
                </div>

                <span className="rounded-full bg-blue-100 px-3 py-1 text-sm font-semibold text-blue-700">
                  {filtered.length} Item(s)
                </span>

              </div>

              <div className="relative mt-4">

                <Search
                  size={17}
                  className="absolute left-3 top-2.5 text-slate-400"
                />

                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search form, booklet, or receipt number..."
                  className="w-full rounded-lg border bg-white py-2 pl-10 pr-3 text-sm outline-none focus:border-blue-500"
                />

              </div>

            </div>

            <div className="flex-1 overflow-auto">

              <table className="w-full text-sm">

                <thead className="sticky top-0 z-10 bg-slate-100">

                  <tr className="text-left text-xs font-semibold uppercase text-slate-600">

                    <th className="px-3 py-3">#</th>
                    <th className="px-3 py-3">Code</th>
                    <th className="px-3 py-3">Accountable Form</th>
                    <th className="px-3 py-3 text-center">
                      Requested
                    </th>
                    <th className="px-3 py-3">
                      Issued Booklets
                    </th>

                  </tr>

                </thead>

                <tbody>

                  {loading ? (

                    <tr>
                      <td colSpan={5} className="p-10 text-center text-slate-500">
                        Loading...
                      </td>
                    </tr>

                  ) : paginated.length === 0 ? (

                    <tr>
                      <td colSpan={5} className="p-10 text-center">

                        <div className="flex flex-col items-center gap-2 text-slate-400">
                          <FileText size={36} />

                          <p className="font-medium text-slate-600">
                            No records found.
                          </p>
                        </div>

                      </td>
                    </tr>

                  ) : (

                    paginated.map((item, index) => (

                      <tr
                        key={item.id}
                        className="border-b border-slate-100 align-top hover:bg-slate-50"
                      >

                        <td className="px-3 py-3 text-slate-500">
                          {(page - 1) * ROWS_PER_PAGE + index + 1}
                        </td>

                        <td className="px-3 py-3 font-semibold text-blue-700">
                          {item.form_code}
                        </td>

                        <td className="px-3 py-3">
                          <p className="font-medium text-slate-800">
                            {item.form_name}
                          </p>

                          {item.remarks && (
                            <p className="mt-1 text-xs text-slate-400">
                              {item.remarks}
                            </p>
                          )}
                        </td>

                        <td className="px-3 py-3 text-center font-semibold">
                          {item.quantity}
                        </td>

                        <td className="px-3 py-3">

                          {item.booklets?.length > 0 ? (

                            <div className="space-y-2">

                              {item.booklets.map((booklet: any) => (

                                <div
                                  key={booklet.booklet_registration_id}
                                  className="rounded-lg border border-slate-200 bg-white p-3"
                                >

                                  <div className="flex items-center justify-between gap-2">

                                    <div>
                                      <p className="font-semibold text-slate-800">
                                        {booklet.booklet_no}
                                      </p>

                                      <p className="text-xs text-slate-500">
                                        RAT: {booklet.rat_no}
                                      </p>
                                    </div>

                                    <span className="rounded-full bg-blue-50 px-2 py-1 text-xs font-medium text-blue-700">
                                      {booklet.booklet_status}
                                    </span>

                                  </div>

                                  <div className="mt-3 grid grid-cols-2 gap-3">

                                    <div>
                                      <p className="text-[10px] font-semibold uppercase text-slate-400">
                                        Serial From
                                      </p>

                                      <p className="font-mono text-sm font-semibold text-slate-700">
                                        {String(booklet.series_from ?? "-")}
                                      </p>
                                    </div>

                                    <div>
                                      <p className="text-[10px] font-semibold uppercase text-slate-400">
                                        Serial To
                                      </p>

                                      <p className="font-mono text-sm font-semibold text-slate-700">
                                        {String(booklet.series_to ?? "-")}
                                      </p>
                                    </div>

                                  </div>

                                  <div className="mt-2 flex items-center justify-between border-t pt-2 text-xs">

                                    <span className="text-slate-500">
                                      Receipt Count
                                    </span>

                                    <span className="font-semibold text-slate-700">
                                      {booklet.receipt_count}
                                    </span>

                                  </div>

                                  <div className="mt-1 flex items-center justify-between text-xs">

                                    <span className="text-slate-500">
                                      Fiscal Year
                                    </span>

                                    <span className="font-medium text-slate-700">
                                      {booklet.fiscal_year}
                                    </span>

                                  </div>

                                </div>

                              ))}

                            </div>

                          ) : (

                            <span className="text-xs italic text-slate-400">
                              No booklet assigned yet
                            </span>

                          )}

                        </td>

                      </tr>

                    ))

                  )}

                </tbody>

              </table>

            </div>

            {/* PAGINATION */}
            <div className="flex items-center justify-between border-t bg-slate-50 px-4 py-3">

              <button
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page === 1}
                className="rounded-lg border bg-white px-3 py-1.5 text-xs disabled:opacity-40"
              >
                Previous
              </button>

              <span className="text-xs font-medium text-slate-600">
                Page {page} of {Math.max(totalPages, 1)}
              </span>

              <button
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                disabled={page >= totalPages}
                className="rounded-lg border bg-white px-3 py-1.5 text-xs disabled:opacity-40"
              >
                Next
              </button>

            </div>

          </div>

          {/* RIGHT - INFORMATION */}
          <div className="col-span-4 space-y-4 overflow-auto">

            {/* REQUEST INFORMATION */}
            <div className="overflow-hidden rounded-xl border">

              <div className="border-b bg-slate-50 p-4">

                <div className="flex items-center gap-2">
                  <ClipboardList className="text-blue-600" size={20} />

                  <h3 className="font-semibold">
                    Request Information
                  </h3>
                </div>

              </div>

              <div className="space-y-3 p-4">

                <Info
                  label="RIS Number"
                  value={details?.ris_no}
                />

                <Info
                  label="RIS Status"
                  value={<StatusBadge status={details?.status} />}
                />

                <Info
                  label="Requested By"
                  value={details?.requested_by}
                />

                <Info
                  label="RIS Date"
                  value={formatDate(details?.request_date)}
                />

                <Info
                  label="Approved Date"
                  value={formatDate(details?.approved_date)}
                />

                <Info
                  label="Approved By"
                  value={details?.approved_by}
                />

                <Info
                  label="Remarks"
                  value={details?.remarks}
                />

              </div>

            </div>

            {/* WORKFLOW TIMELINE */}
            <div className="overflow-hidden rounded-xl border">

              <div className="border-b bg-slate-50 p-4">

                <div className="flex items-center gap-2">
                  <Calendar className="text-blue-600" size={20} />

                  <h3 className="font-semibold">
                    Workflow Timeline
                  </h3>
                </div>

              </div>

              <div className="space-y-4 p-4">

                <TimelineItem
                  title="Created"
                  date={details?.created_at}
                />

                <TimelineItem
                  title="Submitted"
                  date={details?.submitted_at}
                />

                <TimelineItem
                  title="Reviewed"
                  date={details?.reviewed_at}
                />

                <TimelineItem
                  title="Approved"
                  date={details?.approved_date}
                />

                <TimelineItem
                  title="Returned"
                  date={details?.returned_at}
                />

                <TimelineItem
                  title="Rejected"
                  date={details?.rejected_at}
                />

                <TimelineItem
                  title="Cancelled"
                  date={details?.cancelled_at}
                />

              </div>

            </div>

            {/* REJECTION / RETURN REASON */}
            {(details?.rejection_reason || details?.return_reason) && (

              <div className="rounded-xl border border-orange-200 bg-orange-50 p-4">

                {details?.rejection_reason && (
                  <Info
                    label="Rejection Reason"
                    value={details.rejection_reason}
                  />
                )}

                {details?.return_reason && (
                  <Info
                    label="Return Reason"
                    value={details.return_reason}
                  />
                )}

              </div>

            )}

          </div>

        </div>

      </div>

    </div>
  );
}

// ============================================================
// INFO
// ============================================================

function Info({
  label,
  value,
}: {
  label: string;
  value: any;
}) {
  return (
    <div>
      <div className="mb-1 text-xs font-semibold uppercase tracking-wide text-slate-500">
        {label}
      </div>

      <div className="rounded-lg border bg-slate-50 px-3 py-2 text-sm text-slate-800">
        {value || "-"}
      </div>
    </div>
  );
}

// ============================================================
// STATUS BADGE
// ============================================================

function StatusBadge({
  status,
}: {
  status?: string;
}) {
  const value = (status ?? "").toLowerCase();

  const color =
    value === "approved"
      ? "bg-green-100 text-green-700"
      : value === "pending"
      ? "bg-yellow-100 text-yellow-700"
      : value === "rejected"
      ? "bg-red-100 text-red-700"
      : value === "returned"
      ? "bg-orange-100 text-orange-700"
      : value === "cancelled"
      ? "bg-slate-200 text-slate-700"
      : value === "submitted"
      ? "bg-blue-100 text-blue-700"
      : value === "issued"
      ? "bg-indigo-100 text-indigo-700"
      : "bg-slate-100 text-slate-700";

  return (
    <span
      className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ${color}`}
    >
      {status ?? "-"}
    </span>
  );
}

// ============================================================
// TIMELINE
// ============================================================

function TimelineItem({
  title,
  date,
}: {
  title: string;
  date: string | null | undefined;
}) {
  const completed = !!date;

  return (
    <div className="flex gap-3">

      <div className="mt-1">
        <div
          className={`h-3.5 w-3.5 rounded-full ${
            completed
              ? "bg-green-500"
              : "border-2 border-slate-300 bg-white"
          }`}
        />
      </div>

      <div className="flex-1">

        <div className="text-sm font-medium text-slate-800">
          {title}
        </div>

        <div className="mt-1 text-xs text-slate-500">
          {completed
            ? new Date(date!).toLocaleString("en-PH", {
                month: "short",
                day: "numeric",
                year: "numeric",
                hour: "numeric",
                minute: "2-digit",
              })
            : "Not yet"}
        </div>

      </div>

    </div>
  );
}

// ============================================================
// DATE FORMAT
// ============================================================

function formatDate(date?: string | null) {
  if (!date) return "-";

  return new Date(date).toLocaleDateString("en-PH");
}
