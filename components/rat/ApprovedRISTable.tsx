
"use client";

import {
  Fragment,
  useEffect,
  useMemo,
  useState,
} from "react";

import {
  Search,
  RefreshCw,
  ChevronDown,
  ChevronRight,
  FileText,
  Calendar,
  User,
  Package,
} from "lucide-react";

type Props = {
  data: any[];
  loading: boolean;
  selected: any;
  search: string;
  onSearch: (value: string) => void;
  onRefresh: () => void;
  onSelect: (row: any) => void;
};

export default function ApprovedRISTable({
  data,
  loading,
  selected,
  search,
  onSearch,
  onRefresh,
  onSelect,
}: Props) {
  const [page, setPage] = useState(1);
  const [expandedRows, setExpandedRows] = useState<string[]>([]);

  const ROWS_PER_PAGE = 10;

  useEffect(() => {
    setPage(1);
    setExpandedRows([]);
  }, [search]);

  const filtered = useMemo(() => {
    const keyword = search.toLowerCase().trim();

    return data.filter((row) => {
      return (
        row.ris_no?.toLowerCase().includes(keyword) ||
        row.accountable_officer?.toLowerCase().includes(keyword)
      );
    });
  }, [data, search]);

  const totalPages = Math.max(
    1,
    Math.ceil(filtered.length / ROWS_PER_PAGE)
  );

  const paginated = filtered.slice(
    (page - 1) * ROWS_PER_PAGE,
    page * ROWS_PER_PAGE
  );

  const currentPageIds = paginated.map((row) => row.id);

  const allExpanded =
    currentPageIds.length > 0 &&
    currentPageIds.every((id) => expandedRows.includes(id));

  const toggleRow = (id: string) => {
    setExpandedRows((previous) =>
      previous.includes(id)
        ? previous.filter((item) => item !== id)
        : [...previous, id]
    );
  };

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

  const formatQuantity = (value: any) =>
    Number(value ?? 0).toLocaleString("en-PH");

  const renderExpandedDetails = (row: any) => (
    <div className="grid grid-cols-1 gap-4 border-t border-slate-200 bg-[#faf9f5] px-4 py-4 sm:grid-cols-2 lg:grid-cols-4 sm:px-6">
      <div>
        <p className="text-xs text-slate-500">RIS Number</p>
        <p className="mt-1 break-words font-medium text-slate-800">
          {row.ris_no || "-"}
        </p>
      </div>

      <div>
        <p className="text-xs text-slate-500">Request Date</p>
        <p className="mt-1 font-medium text-slate-800">
          {formatDate(row.request_date)}
        </p>
      </div>

      <div>
        <p className="text-xs text-slate-500">Accountable Officer</p>
        <p className="mt-1 break-words font-medium text-slate-800">
          {row.accountable_officer || "-"}
        </p>
      </div>

      <div>
        <p className="text-xs text-slate-500">Total Quantity</p>
        <p className="mt-1 font-bold text-slate-800">
          {formatQuantity(row.quantity)}
        </p>
      </div>
    </div>
  );

  return (
    <div className="w-full min-w-0 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
      {/* HEADER */}
      <div className="flex flex-col gap-3 border-b border-slate-200 p-3 sm:p-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex shrink-0 items-center gap-3">
          <div className="min-w-0">
            <h2 className="whitespace-nowrap text-sm font-semibold text-slate-800">
              Approved RIS
            </h2>

            <p className="text-xs text-slate-500">
              {filtered.length} approved request(s)
            </p>
          </div>
        </div>

        {/* SEARCH AND REFRESH */}
        <div className="flex min-w-0 flex-col gap-2 sm:flex-row sm:items-center lg:max-w-[600px]">
          <div className="relative min-w-0 flex-1">
            <Search
              size={16}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
            />

            <input
              type="text"
              value={search}
              onChange={(e) => onSearch(e.target.value)}
              placeholder="Search RIS or officer..."
              className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
            />
          </div>

          <button
            type="button"
            onClick={onRefresh}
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
          Loading approved RIS...
        </div>
      )}

      {/* EMPTY */}
      {!loading && filtered.length === 0 && (
        <div className="flex flex-col items-center justify-center gap-3 py-12 text-slate-500">
          <FileText size={40} />
          <p className="text-sm">No approved RIS requests found.</p>
        </div>
      )}

      {!loading && filtered.length > 0 && (
        <>
          {/* DESKTOP TABLE - HIDDEN ON MOBILE */}
          <div className="hidden w-full min-w-0 md:block">
            <table className="w-full table-fixed border-collapse text-xs lg:text-sm">
              <colgroup>
                <col style={{ width: "23%" }} />
                <col style={{ width: "18%" }} />
                <col style={{ width: "34%" }} />
                <col style={{ width: "15%" }} />
                <col style={{ width: "10%" }} />
              </colgroup>

              <thead>
                <tr className="bg-[#173653] text-white">
                  <th className="px-2 py-3 text-left font-semibold lg:px-3">
                    RIS NUMBER
                  </th>

                  <th className="px-2 py-3 text-left font-semibold lg:px-3">
                    REQUEST DATE
                  </th>

                  <th className="px-2 py-3 text-left font-semibold lg:px-3">
                    ACCOUNTABLE OFFICER
                  </th>

                  <th className="px-2 py-3 text-center font-semibold lg:px-3">
                    QUANTITY
                  </th>

                  {/* EXPAND BUTTON COLUMN - FAR RIGHT */}
                  <th className="px-2 py-3 text-center font-semibold">
                    <span className="sr-only">Expand</span>
                  </th>
                </tr>
              </thead>

              <tbody>
                {paginated.map((row) => {
                  const expanded = expandedRows.includes(row.id);
                  const isSelected = selected?.id === row.id;

                  return (
                    <Fragment key={row.id}>
                      <tr
                        className={`border-b border-slate-200 transition ${
                          isSelected
                            ? "bg-blue-50"
                            : expanded
                              ? "bg-[#f4f3ed]"
                              : "bg-white hover:bg-slate-50"
                        }`}
                      >
                        <td
                          onClick={() => onSelect(row)}
                          className="cursor-pointer break-words px-2 py-3 font-semibold text-slate-800 lg:px-3"
                        >
                          {row.ris_no || "-"}
                        </td>

                        <td
                          onClick={() => onSelect(row)}
                          className="cursor-pointer px-2 py-3 text-slate-600 lg:px-3"
                        >
                          {formatDate(row.request_date)}
                        </td>

                        <td
                          onClick={() => onSelect(row)}
                          className="cursor-pointer break-words px-2 py-3 text-slate-700 lg:px-3"
                        >
                          {row.accountable_officer || "-"}
                        </td>

                        <td
                          onClick={() => onSelect(row)}
                          className="cursor-pointer px-2 py-3 text-center font-semibold lg:px-3"
                        >
                          {formatQuantity(row.quantity)}
                        </td>

                        {/* EXPAND BUTTON AT FAR RIGHT */}
                        <td className="px-2 py-3 text-center">
                          <button
                            type="button"
                            onClick={() => toggleRow(row.id)}
                            aria-label={
                              expanded ? "Collapse RIS" : "Expand RIS"
                            }
                            aria-expanded={expanded}
                            className="mx-auto flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 transition hover:bg-slate-200 hover:text-blue-700"
                          >
                            {expanded ? (
                              <ChevronDown size={17} />
                            ) : (
                              <ChevronRight size={17} />
                            )}
                          </button>
                        </td>
                      </tr>

                      {expanded && (
                        <tr className="border-b border-slate-200">
                          <td colSpan={5} className="p-0">
                            {renderExpandedDetails(row)}
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* MOBILE CARDS - HIDDEN ON TABLET AND DESKTOP */}
          <div className="space-y-3 p-3 md:hidden">
            {paginated.map((row) => {
              const expanded = expandedRows.includes(row.id);
              const isSelected = selected?.id === row.id;

              return (
                <div
                  key={row.id}
                  className={`overflow-hidden rounded-xl border ${
                    isSelected
                      ? "border-blue-400 bg-blue-50"
                      : "border-slate-200 bg-white"
                  }`}
                >
                  {/* MOBILE HEADER */}
                  <div className="flex items-start justify-between gap-3 p-3">
                    <button
                      type="button"
                      onClick={() => onSelect(row)}
                      className="min-w-0 flex-1 text-left"
                    >
                      <div className="flex items-center gap-2">
                        <FileText
                          size={16}
                          className="shrink-0 text-blue-600"
                        />

                        <span className="break-all text-sm font-bold text-slate-800">
                          {row.ris_no}
                        </span>
                      </div>

                      <div className="mt-2 flex items-start gap-2 text-xs text-slate-500">
                        <User size={13} className="mt-0.5 shrink-0" />

                        <span className="break-words">
                          {row.accountable_officer || "-"}
                        </span>
                      </div>
                    </button>

                    {/* EXPAND BUTTON AT RIGHT */}
                    <button
                      type="button"
                      onClick={() => toggleRow(row.id)}
                      aria-label={
                        expanded ? "Collapse RIS" : "Expand RIS"
                      }
                      aria-expanded={expanded}
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-blue-700"
                    >
                      {expanded ? (
                        <ChevronDown size={18} />
                      ) : (
                        <ChevronRight size={18} />
                      )}
                    </button>
                  </div>

                  {/* MOBILE METADATA */}
                  <div className="grid grid-cols-2 gap-3 border-t border-slate-100 px-3 py-3">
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
                        Total Quantity
                      </p>

                      <div className="mt-1 flex items-center gap-1.5 text-sm font-bold text-slate-800">
                        <Package size={13} className="text-slate-400" />
                        {formatQuantity(row.quantity)}
                      </div>
                    </div>
                  </div>

                  {/* MOBILE EXPANDED DETAILS */}
                  {expanded && (
                    <div className="border-t border-slate-200 bg-[#faf9f5] p-3">
                      <div className="grid grid-cols-1 gap-3 rounded-lg border border-slate-200 bg-white p-3 sm:grid-cols-2">
                        <div>
                          <p className="text-[10px] uppercase text-slate-400">
                            RIS Number
                          </p>
                          <p className="mt-1 break-words text-sm font-medium text-slate-800">
                            {row.ris_no || "-"}
                          </p>
                        </div>

                        <div>
                          <p className="text-[10px] uppercase text-slate-400">
                            Request Date
                          </p>
                          <p className="mt-1 text-sm font-medium text-slate-800">
                            {formatDate(row.request_date)}
                          </p>
                        </div>

                        <div>
                          <p className="text-[10px] uppercase text-slate-400">
                            Accountable Officer
                          </p>
                          <p className="mt-1 break-words text-sm font-medium text-slate-800">
                            {row.accountable_officer || "-"}
                          </p>
                        </div>

                        <div>
                          <p className="text-[10px] uppercase text-slate-400">
                            Total Quantity
                          </p>
                          <p className="mt-1 text-sm font-bold text-slate-800">
                            {formatQuantity(row.quantity)}
                          </p>
                        </div>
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
              Showing {(page - 1) * ROWS_PER_PAGE + 1} to{" "}
              {Math.min(page * ROWS_PER_PAGE, filtered.length)} of{" "}
              {filtered.length} approved requests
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
  );
}
