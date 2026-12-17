
"use client";

import { useMemo, useState } from "react";
import { Search, FileText, Plus, Filter, X } from "lucide-react";

type Booklet = {
  rat_id: string;
  rat_no: string;
  ris_request_item_id: string;
  accountable_form_id: string;
  form_code: string;
  form_name: string;
  booklet_registration_id: string;
  booklet_no: string;
  fiscal_year: number;
  series: string;
  series_from: number | string;
  series_to: number | string;
  receipt_count: number;
  current_or: number | string;
  booklet_status: string;
  issued_at: string | null;
  remarks: string | null;
};

type RISRequest = {
  id: string;
  ris_no: string;
  request_date: string;
  status: string;
  remarks: string;
  accountable_officer: string;
  quantity: number;
  booklets: Booklet[];
};

type Props = {
  data: RISRequest[];
  loading: boolean;
  search: string;
  page: number;
  totalPages: number;
  onSearch: React.Dispatch<React.SetStateAction<string>>;
  onPageChange: (page: number) => void;
  onSelect: (row: RISRequest) => void;
  onRequest: () => void;
};

export default function RISTable({
  data,
  loading,
  search,
  page,
  totalPages,
  onSearch,
  onPageChange,
  onSelect,
  onRequest,
}: Props) {
  const [monthFilter, setMonthFilter] = useState("");
  const [yearFilter, setYearFilter] = useState("");
  const [formFilter, setFormFilter] = useState("");

  const formatDate = (date: string) => {
    if (!date) return "-";
    return new Date(date).toLocaleDateString("en-PH");
  };

  const getDateParts = (date: string) => {
    const value = String(date ?? "").slice(0, 10);
    const [year, month] = value.split("-");

    return { year, month };
  };

  const formatStatus = (status: string) => {
    switch (status?.toUpperCase()) {
      case "APPROVED":
        return "bg-green-100 text-green-700";
      case "ISSUED":
        return "bg-blue-100 text-blue-700";
      case "PENDING":
        return "bg-yellow-100 text-yellow-700";
      case "REJECTED":
        return "bg-red-100 text-red-700";
      default:
        return "bg-slate-100 text-slate-700";
    }
  };

  // AVAILABLE YEARS
  const years = useMemo(() => {
    return Array.from(
      new Set(
        data
          .map((row) => getDateParts(row.request_date).year)
          .filter(Boolean)
      )
    ).sort((a, b) => Number(b) - Number(a));
  }, [data]);

  // AVAILABLE ACCOUNTABLE FORM TYPES
  const formTypes = useMemo(() => {
    const forms = new Map<string, string>();

    data.forEach((row) => {
      (row.booklets ?? []).forEach((booklet) => {
        if (booklet.form_code) {
          forms.set(
            booklet.form_code,
            `${booklet.form_code} - ${booklet.form_name}`
          );
        }
      });
    });

    return Array.from(forms.entries()).sort((a, b) =>
      a[0].localeCompare(b[0])
    );
  }, [data]);

  // FILTER RECORDS
  const filteredData = useMemo(() => {
    return data
      .map((row) => {
        const booklets = row.booklets ?? [];

        const matchingBooklets = formFilter
          ? booklets.filter(
              (booklet) => booklet.form_code === formFilter
            )
          : booklets;

        return {
          ...row,
          booklets: matchingBooklets,
        };
      })
      .filter((row) => {
        const dateParts = getDateParts(row.request_date);

        // MONTH FILTER
        if (monthFilter && dateParts.month !== monthFilter) {
          return false;
        }

        // YEAR FILTER
        if (yearFilter && dateParts.year !== yearFilter) {
          return false;
        }

        // FORM TYPE FILTER
        if (formFilter && row.booklets.length === 0) {
          return false;
        }

        // SEARCH FILTER
        const keyword = search.trim().toLowerCase();

        if (keyword) {
          const matchesRIS =
            row.ris_no?.toLowerCase().includes(keyword);

          const matchesOfficer =
            row.accountable_officer?.toLowerCase().includes(keyword);

          const matchesStatus =
            row.status?.toLowerCase().includes(keyword);

          const matchesBooklet = row.booklets.some((booklet) => {
            return (
              booklet.booklet_no?.toLowerCase().includes(keyword) ||
              booklet.rat_no?.toLowerCase().includes(keyword) ||
              booklet.form_code?.toLowerCase().includes(keyword) ||
              booklet.form_name?.toLowerCase().includes(keyword) ||
              String(booklet.series_from ?? "").includes(keyword) ||
              String(booklet.series_to ?? "").includes(keyword)
            );
          });

          if (
            !matchesRIS &&
            !matchesOfficer &&
            !matchesStatus &&
            !matchesBooklet
          ) {
            return false;
          }
        }

        return true;
      });
  }, [
    data,
    search,
    monthFilter,
    yearFilter,
    formFilter,
  ]);

  // CLEAR FILTERS
  const hasFilters =
    monthFilter || yearFilter || formFilter || search;

  const clearFilters = () => {
    setMonthFilter("");
    setYearFilter("");
    setFormFilter("");
    onSearch("");
    onPageChange(1);
  };

  return (
    <div className="mx-[2in] bg-white">

      {/* HEADER */}
      <div className="flex flex-wrap items-center justify-between gap-4 pb-4">
        <div>
          <h2 className="text-xl font-bold text-slate-800">
            RIS Requests
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Manage your accountable forms and issued booklets.
          </p>
        </div>

        <button
          onClick={onRequest}
          className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-blue-700"
        >
          <Plus size={18} />
          Request Booklet
        </button>
      </div>

      {/* SEARCH */}
      <div className="flex items-center gap-3 border-y border-slate-200 py-3">
        <div className="relative w-full max-w-md">
          <Search
            size={16}
            className="absolute left-3 top-2.5 text-slate-400"
          />

          <input
            value={search}
            onChange={(e) => {
              onSearch(e.target.value);
              onPageChange(1);
            }}
            placeholder="Search RIS, booklet, or serial number..."
            className="w-full rounded-lg border border-slate-200 bg-white py-1.5 pl-9 pr-3 text-sm outline-none focus:border-blue-500"
          />
        </div>

        <span className="whitespace-nowrap text-xs text-slate-500">
          {filteredData.length} Record(s)
        </span>
      </div>

      {/* FILTERS */}
      <div className="border-b border-slate-200 py-3">
        <div className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
          <Filter size={14} />
          Filter Records
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">

          {/* MONTH FILTER */}
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-500">
              Month
            </label>

            <select
              value={monthFilter}
              onChange={(e) => {
                setMonthFilter(e.target.value);
                onPageChange(1);
              }}
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-blue-500"
            >
              <option value="">All Months</option>
              <option value="01">January</option>
              <option value="02">February</option>
              <option value="03">March</option>
              <option value="04">April</option>
              <option value="05">May</option>
              <option value="06">June</option>
              <option value="07">July</option>
              <option value="08">August</option>
              <option value="09">September</option>
              <option value="10">October</option>
              <option value="11">November</option>
              <option value="12">December</option>
            </select>
          </div>

          {/* YEAR FILTER */}
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-500">
              Year
            </label>

            <select
              value={yearFilter}
              onChange={(e) => {
                setYearFilter(e.target.value);
                onPageChange(1);
              }}
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-blue-500"
            >
              <option value="">All Years</option>

              {years.map((year) => (
                <option key={year} value={year}>
                  {year}
                </option>
              ))}
            </select>
          </div>

          {/* FORM TYPE FILTER */}
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-500">
              Form Type
            </label>

            <select
              value={formFilter}
              onChange={(e) => {
                setFormFilter(e.target.value);
                onPageChange(1);
              }}
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-blue-500"
            >
              <option value="">All Form Types</option>

              {formTypes.map(([code, name]) => (
                <option key={code} value={code}>
                  {name}
                </option>
              ))}
            </select>
          </div>

        </div>

        {/* CLEAR FILTERS */}
        {hasFilters && (
          <div className="mt-3 flex justify-end">
            <button
              onClick={clearFilters}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-red-600 hover:text-red-700"
            >
              <X size={14} />
              Clear Filters
            </button>
          </div>
        )}
      </div>

      {/* TABLE */}
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-slate-200 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
              <th className="px-3 py-2">RIS No.</th>
              <th className="px-3 py-2">Date</th>
              <th className="px-3 py-2">Booklet No.</th>
              <th className="px-3 py-2">Form Type</th>
              <th className="px-3 py-2">Serial Range</th>
              <th className="px-3 py-2 text-center">Qty</th>
              <th className="px-3 py-2 text-center">Status</th>
            </tr>
          </thead>

          <tbody>
            {loading ? (
              <tr>
                <td colSpan={7} className="py-10 text-center text-slate-500">
                  Loading records...
                </td>
              </tr>
            ) : filteredData.length === 0 ? (
              <tr>
                <td colSpan={7} className="py-10 text-center">
                  <div className="flex flex-col items-center gap-2 text-slate-400">
                    <FileText size={32} />
                    <p className="font-medium text-slate-600">
                      No RIS Requests Found
                    </p>
                    <p className="text-xs">
                      Try changing your search or filter criteria.
                    </p>
                  </div>
                </td>
              </tr>
            ) : (
              filteredData.flatMap((row) => {
                const booklets = row.booklets ?? [];

                if (booklets.length === 0) {
                  return [
                    <tr
                      key={row.id}
                      onClick={() => onSelect(row)}
                      className="cursor-pointer border-b border-slate-100 transition hover:bg-slate-50"
                    >
                      <td className="px-3 py-2 font-semibold text-blue-700">
                        {row.ris_no}
                      </td>

                      <td className="px-3 py-2 text-slate-600">
                        {formatDate(row.request_date)}
                      </td>

                      <td className="px-3 py-2 text-slate-400">
                        Not yet assigned
                      </td>

                      <td className="px-3 py-2 text-slate-400">-</td>
                      <td className="px-3 py-2 text-slate-400">-</td>

                      <td className="px-3 py-2 text-center font-semibold">
                        {row.quantity}
                      </td>

                      <td className="px-3 py-2 text-center">
                        <span
                          className={`rounded-full px-2.5 py-1 text-xs font-semibold ${formatStatus(row.status)}`}
                        >
                          {row.status}
                        </span>
                      </td>
                    </tr>,
                  ];
                }

                return booklets.map((booklet, index) => (
                  <tr
                    key={`${row.id}-${booklet.booklet_registration_id}`}
                    onClick={() => onSelect(row)}
                    className="cursor-pointer border-b border-slate-100 transition hover:bg-slate-50"
                  >
                    <td className="px-3 py-2">
                      {index === 0 ? (
                        <span className="font-semibold text-blue-700">
                          {row.ris_no}
                        </span>
                      ) : (
                        <span className="pl-3 text-slate-300">↳</span>
                      )}
                    </td>

                    <td className="px-3 py-2 text-slate-600">
                      {index === 0 ? formatDate(row.request_date) : ""}
                    </td>

                    <td className="px-3 py-2 font-semibold text-slate-800">
                      {booklet.booklet_no || "-"}
                    </td>

                    <td className="px-3 py-2">
                      <div className="font-medium text-slate-700">
                        {booklet.form_code}
                      </div>
                      <div className="text-xs text-slate-400">
                        {booklet.form_name}
                      </div>
                    </td>

                    {/* RECEIPT NUMBERS WITHOUT COMMAS */}
                    <td className="whitespace-nowrap px-3 py-2 font-mono text-xs text-slate-600">
                      {String(booklet.series_from ?? "-")}
                      {" - "}
                      {String(booklet.series_to ?? "-")}
                    </td>

                    <td className="px-3 py-2 text-center font-semibold text-slate-700">
                      {booklet.receipt_count}
                    </td>

                    <td className="px-3 py-2 text-center">
                      {index === 0 ? (
                        <span
                          className={`rounded-full px-2.5 py-1 text-xs font-semibold ${formatStatus(row.status)}`}
                        >
                          {row.status}
                        </span>
                      ) : (
                        <span className="text-xs text-slate-400">
                          {booklet.booklet_status}
                        </span>
                      )}
                    </td>
                  </tr>
                ));
              })
            )}
          </tbody>
        </table>
      </div>

      {/* PAGINATION */}
      <div className="flex items-center justify-between border-t border-slate-200 py-3">
        <p className="text-xs text-slate-500">
          Page {page} of {Math.max(totalPages, 1)}
        </p>

        <div className="flex gap-2">
          <button
            onClick={() => onPageChange(page - 1)}
            disabled={page <= 1}
            className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs transition hover:bg-slate-50 disabled:opacity-40"
          >
            Previous
          </button>

          <button
            onClick={() => onPageChange(page + 1)}
            disabled={page >= totalPages}
            className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs transition hover:bg-slate-50 disabled:opacity-40"
          >
            Next
          </button>
        </div>
      </div>

    </div>
  );
}
