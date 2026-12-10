
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Search,
  RefreshCw,
  AlertCircle,
  BookOpen,
  Filter,
  ChevronLeft,
  ChevronRight,
  X,
} from "lucide-react";

import SOEPageHeader from "../../../components/soe-management/SOEPageHeader";
import SOEDataTable, {
  SOEColumn,
} from "../../../components/soe-management/SOEDataTable";

// =====================================================
// TYPES
// =====================================================

type Sector = {
  id: string;
  sector_code: string;
  sector_name: string;
  is_active: boolean;
};

type SOEFunction = {
  id: string;
  function_code: string;
  function_name: string;
  sector_id: string;
  is_active: boolean;
};

type ReportingLine = {
  id: string;
  line_code: string | null;
  line_name: string;
  function_id: string;
  is_active: boolean;
};

type LedgerEntry = {
  id: string;
  dv_id: string;
  dv_no?: string | null;
  release_id: string;
  dv_item_id?: string | null;
  dv_deduction_id?: string | null;
  entry_type: string;
  sector_id: string;
  function_id: string;
  office_id?: string | null;
  sub_office_id?: string | null;
  category_id?: string | null;
  account_id?: string | null;
  reporting_line_id?: string | null;
  transaction_date: string;
  amount: number | string;
  description?: string | null;
  settlement_id?: string | null;
  sector_name?: string;
  function_name?: string;
  line_name?: string;
  line_code?: string | null;
};

type Pagination = {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
};

// =====================================================
// CONSTANTS
// =====================================================

const ENTRY_TYPES = [
  {
    value: "operating_disbursement",
    label: "Operating Disbursement",
  },
  {
    value: "withheld_deduction",
    label: "Withheld Deduction",
  },
  {
    value: "trust_liability_payment",
    label: "Trust Liability Payment",
  },
];

const PAGE_SIZE = 20;

// =====================================================
// HELPERS
// =====================================================

function formatCurrency(value: number | string) {
  return new Intl.NumberFormat("en-PH", {
    style: "currency",
    currency: "PHP",
    minimumFractionDigits: 2,
  }).format(Number(value || 0));
}

function formatEntryType(value: string) {
  return (
    ENTRY_TYPES.find((item) => item.value === value)?.label ??
    value.replaceAll("_", " ")
  );
}

function getEntryTypeClass(value: string) {
  switch (value) {
    case "operating_disbursement":
      return "bg-blue-50 text-blue-700";

    case "withheld_deduction":
      return "bg-amber-50 text-amber-700";

    case "trust_liability_payment":
      return "bg-green-50 text-green-700";

    default:
      return "bg-slate-100 text-slate-600";
  }
}

function getCurrentYear() {
  return new Date().getFullYear();
}

// =====================================================
// MAIN COMPONENT
// =====================================================

export default function SOELedgerPage() {
  const [entries, setEntries] = useState<LedgerEntry[]>([]);
  const [sectors, setSectors] = useState<Sector[]>([]);
  const [functions, setFunctions] = useState<SOEFunction[]>([]);
  const [reportingLines, setReportingLines] = useState<ReportingLine[]>([]);

  const [loading, setLoading] = useState(true);
  const [loadingFilters, setLoadingFilters] = useState(true);

  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");

  const [year, setYear] = useState(String(getCurrentYear()));
  const [month, setMonth] = useState("");
  const [entryType, setEntryType] = useState("");
  const [sectorId, setSectorId] = useState("");
  const [functionId, setFunctionId] = useState("");
  const [reportingLineId, setReportingLineId] = useState("");

  const [page, setPage] = useState(1);

  const [pagination, setPagination] = useState<Pagination>({
    page: 1,
    limit: PAGE_SIZE,
    total: 0,
    totalPages: 1,
  });

  const [error, setError] = useState("");

  // =====================================================
  // FILTER OPTIONS
  // =====================================================

  const availableFunctions = useMemo(() => {
    return functions.filter(
      (item) => !sectorId || item.sector_id === sectorId
    );
  }, [functions, sectorId]);

  const availableLines = useMemo(() => {
    return reportingLines.filter(
      (item) => !functionId || item.function_id === functionId
    );
  }, [reportingLines, functionId]);

  // =====================================================
  // FETCH FILTERS
  // =====================================================

  const fetchFilters = useCallback(async () => {
    setLoadingFilters(true);

    try {
      const [
        sectorResponse,
        functionResponse,
        lineResponse,
      ] = await Promise.all([
        fetch("/budget/api/soe/management/sectors", {
          cache: "no-store",
        }),
        fetch("/budget/api/soe/management/functions", {
          cache: "no-store",
        }),
        fetch("/budget/api/soe/management/reporting-lines", {
          cache: "no-store",
        }),
      ]);

      const [
        sectorResult,
        functionResult,
        lineResult,
      ] = await Promise.all([
        sectorResponse.json(),
        functionResponse.json(),
        lineResponse.json(),
      ]);

      if (!sectorResponse.ok || !sectorResult.success) {
        throw new Error(
          sectorResult.message || "Unable to load sectors."
        );
      }

      if (!functionResponse.ok || !functionResult.success) {
        throw new Error(
          functionResult.message || "Unable to load functions."
        );
      }

      if (!lineResponse.ok || !lineResult.success) {
        throw new Error(
          lineResult.message || "Unable to load reporting lines."
        );
      }

      setSectors(
        Array.isArray(sectorResult.data)
          ? sectorResult.data
          : []
      );

      setFunctions(
        Array.isArray(functionResult.data)
          ? functionResult.data
          : []
      );

      setReportingLines(
        Array.isArray(lineResult.data)
          ? lineResult.data
          : []
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to load filters."
      );
    } finally {
      setLoadingFilters(false);
    }
  }, []);

  // =====================================================
  // FETCH LEDGER
  // =====================================================

  const fetchLedger = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const params = new URLSearchParams();

      if (year) params.set("year", year);
      if (month) params.set("month", month);
      if (entryType) params.set("entry_type", entryType);
      if (sectorId) params.set("sector_id", sectorId);
      if (functionId) params.set("function_id", functionId);

      if (reportingLineId) {
        params.set("reporting_line_id", reportingLineId);
      }

      if (search.trim()) {
        params.set("search", search.trim());
      }

      params.set("page", String(page));
      params.set("limit", String(PAGE_SIZE));

      const response = await fetch(
        `/budget/api/soe/management/ledger?${params.toString()}`,
        {
          cache: "no-store",
        }
      );

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(
          result.message || "Unable to load SOE ledger."
        );
      }

      setEntries(
        Array.isArray(result.data)
          ? result.data
          : []
      );

      if (result.pagination) {
        setPagination({
          page: Number(result.pagination.page ?? page),
          limit: Number(result.pagination.limit ?? PAGE_SIZE),
          total: Number(result.pagination.total ?? 0),
          totalPages: Math.max(
            1,
            Number(result.pagination.totalPages ?? 1)
          ),
        });
      } else {
        setPagination({
          page,
          limit: PAGE_SIZE,
          total: Array.isArray(result.data)
            ? result.data.length
            : 0,
          totalPages: 1,
        });
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to load SOE ledger."
      );

      setEntries([]);
    } finally {
      setLoading(false);
    }
  }, [
    year,
    month,
    entryType,
    sectorId,
    functionId,
    reportingLineId,
    search,
    page,
  ]);

  // =====================================================
  // EFFECTS
  // =====================================================

  useEffect(() => {
    fetchFilters();
  }, [fetchFilters]);

  useEffect(() => {
    fetchLedger();
  }, [fetchLedger]);

  // =====================================================
  // HANDLERS
  // =====================================================

  const handleApplySearch = () => {
    setPage(1);
    setSearch(searchInput);
  };

  const handleClearFilters = () => {
    setYear(String(getCurrentYear()));
    setMonth("");
    setEntryType("");
    setSectorId("");
    setFunctionId("");
    setReportingLineId("");
    setSearch("");
    setSearchInput("");
    setPage(1);
  };

  // =====================================================
  // SUMMARY CALCULATIONS
  // =====================================================

  const operatingCount = entries.filter(
    (item) => item.entry_type === "operating_disbursement"
  ).length;

  const deductionCount = entries.filter(
    (item) => item.entry_type === "withheld_deduction"
  ).length;

  const trustPaymentCount = entries.filter(
    (item) => item.entry_type === "trust_liability_payment"
  ).length;

  const totalDisbursed = entries
    .filter(
      (item) => item.entry_type !== "withheld_deduction"
    )
    .reduce(
      (sum, item) =>
        sum + Math.abs(Number(item.amount || 0)),
      0
    );

  const totalDeductions = entries
    .filter(
      (item) => item.entry_type === "withheld_deduction"
    )
    .reduce(
      (sum, item) =>
        sum + Math.abs(Number(item.amount || 0)),
      0
    );

  // =====================================================
  // TABLE COLUMNS
  // =====================================================

  const columns: SOEColumn<LedgerEntry>[] = [
    {
      key: "dv_no",
      label: "DV Number",
      render: (item) => (
        <div className="min-w-[130px]">
          <p className="font-semibold whitespace-nowrap text-slate-800">
            {item.dv_no || "—"}
          </p>

          <p className="mt-0.5 text-xs text-slate-400">
            Release: {item.release_id}
          </p>
        </div>
      ),
    },

    {
      key: "entry_type",
      label: "Entry Type",
      render: (item) => (
        <span
          className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${getEntryTypeClass(
            item.entry_type
          )}`}
        >
          {formatEntryType(item.entry_type)}
        </span>
      ),
    },

    {
      key: "reporting_line",
      label: "Reporting Line",
      render: (item) => (
        <div className="min-w-[150px]">
          <p className="font-medium text-slate-700">
            {item.line_name || "—"}
          </p>

          <p className="mt-0.5 text-xs text-slate-400">
            {item.sector_name || "—"}
            {item.function_name
              ? ` / ${item.function_name}`
              : ""}
          </p>
        </div>
      ),
    },

    {
      key: "description",
      label: "Description",
      render: (item) => (
        <span
          className="block max-w-xs truncate text-slate-600"
          title={item.description || ""}
        >
          {item.description || "—"}
        </span>
      ),
    },

    // DISBURSED COLUMN
    {
      key: "disbursed",
      label: "Disbursed",
      className: "text-right",
      render: (item) => {
        const isDeduction =
          item.entry_type === "withheld_deduction";

        return (
          <div className="min-w-[130px] text-right">
            {!isDeduction ? (
              <span className="whitespace-nowrap font-semibold tabular-nums text-blue-700">
                {formatCurrency(
                  Math.abs(Number(item.amount || 0))
                )}
              </span>
            ) : (
              <span className="text-slate-300">—</span>
            )}
          </div>
        );
      },
    },

    // DEDUCTIONS COLUMN
    {
      key: "deductions",
      label: "Deductions",
      className: "text-right",
      render: (item) => {
        const isDeduction =
          item.entry_type === "withheld_deduction";

        return (
          <div className="min-w-[130px] text-right">
            {isDeduction ? (
              <span className="whitespace-nowrap font-semibold tabular-nums text-amber-700">
                {formatCurrency(
                  Math.abs(Number(item.amount || 0))
                )}
              </span>
            ) : (
              <span className="text-slate-300">—</span>
            )}
          </div>
        );
      },
    },
  ];

  // =====================================================
  // RENDER
  // =====================================================

  return (
    <div className="min-w-0 space-y-6 p-4 sm:p-6 lg:p-8">

      <SOEPageHeader
        title="SOE Ledger"
        description="Review the Statement of Expenditures entries generated from released disbursement vouchers."
      />

      {/* ERROR MESSAGE */}
      {error && (
        <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          <AlertCircle
            size={18}
            className="mt-0.5 shrink-0"
          />

          <span>{error}</span>

          <button
            type="button"
            onClick={() => setError("")}
            className="ml-auto"
            aria-label="Dismiss error"
          >
            <X size={16} />
          </button>
        </div>
      )}

      {/* SUMMARY CARDS */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">

        {/* Loaded Entries */}
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-slate-500">
                Loaded Entries
              </p>

              <p className="mt-1 text-2xl font-bold text-slate-800">
                {entries.length}
              </p>
            </div>

            <div className="rounded-lg bg-blue-50 p-3 text-blue-600">
              <BookOpen size={21} />
            </div>
          </div>

          <p className="mt-2 text-xs text-slate-400">
            {pagination.total.toLocaleString("en-PH")} matching record(s)
          </p>
        </div>

        {/* Operating Disbursements */}
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="text-sm text-slate-500">
            Operating Disbursements
          </p>

          <p className="mt-1 text-2xl font-bold text-blue-700">
            {operatingCount}
          </p>

          <p className="mt-2 text-xs text-slate-400">
            Entries on this page
          </p>
        </div>

        {/* Withheld Deductions */}
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="text-sm text-slate-500">
            Withheld Deductions
          </p>

          <p className="mt-1 text-2xl font-bold text-amber-700">
            {deductionCount}
          </p>

          <p className="mt-2 text-xs text-slate-400">
            Entries on this page
          </p>
        </div>

        {/* Trust Liability Payments */}
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="text-sm text-slate-500">
            Trust Liability Payments
          </p>

          <p className="mt-1 text-2xl font-bold text-green-700">
            {trustPaymentCount}
          </p>

          <p className="mt-2 text-xs text-slate-400">
            Entries on this page
          </p>
        </div>
      </div>

      {/* AMOUNT SUMMARY */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">

        <div className="rounded-xl border border-blue-100 bg-blue-50/50 p-4">
          <p className="text-sm font-medium text-blue-700">
            Total Disbursed
          </p>

          <p className="mt-2 text-xl font-bold tabular-nums text-blue-800">
            {formatCurrency(totalDisbursed)}
          </p>

          <p className="mt-1 text-xs text-blue-600">
            Non-deduction entries on this page
          </p>
        </div>

        <div className="rounded-xl border border-amber-100 bg-amber-50/50 p-4">
          <p className="text-sm font-medium text-amber-700">
            Total Deductions
          </p>

          <p className="mt-2 text-xl font-bold tabular-nums text-amber-800">
            {formatCurrency(totalDeductions)}
          </p>

          <p className="mt-1 text-xs text-amber-600">
            Withheld deductions on this page
          </p>
        </div>
      </div>

      {/* FILTERS */}
      <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">

        <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-semibold text-slate-800">
              Ledger Filters
            </h2>

            <p className="text-sm text-slate-500">
              Filter entries by date, classification, and reporting structure.
            </p>
          </div>

          <button
            type="button"
            onClick={handleClearFilters}
            className="inline-flex items-center justify-center gap-2 self-start rounded-lg px-3 py-2 text-sm font-medium text-slate-500 transition hover:bg-slate-100 hover:text-slate-700 sm:self-auto"
          >
            <X size={15} />
            Clear filters
          </button>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">

          {/* FISCAL YEAR */}
          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500">
              Fiscal Year
            </label>

            <input
              type="number"
              value={year}
              onChange={(event) => {
                setYear(event.target.value);
                setPage(1);
              }}
              min="2000"
              max="2100"
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-[#6689A5] focus:ring-2 focus:ring-[#6689A5]/15"
            />
          </div>

          {/* MONTH */}
          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500">
              Month
            </label>

            <select
              value={month}
              onChange={(event) => {
                setMonth(event.target.value);
                setPage(1);
              }}
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-[#6689A5] focus:ring-2 focus:ring-[#6689A5]/15"
            >
              <option value="">All months</option>

              {Array.from({ length: 12 }, (_, index) => (
                <option
                  key={index + 1}
                  value={String(index + 1)}
                >
                  {new Date(2000, index, 1).toLocaleString(
                    "en-PH",
                    { month: "long" }
                  )}
                </option>
              ))}
            </select>
          </div>

          {/* ENTRY TYPE */}
          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500">
              Entry Type
            </label>

            <select
              value={entryType}
              onChange={(event) => {
                setEntryType(event.target.value);
                setPage(1);
              }}
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-[#6689A5] focus:ring-2 focus:ring-[#6689A5]/15"
            >
              <option value="">All entry types</option>

              {ENTRY_TYPES.map((item) => (
                <option
                  key={item.value}
                  value={item.value}
                >
                  {item.label}
                </option>
              ))}
            </select>
          </div>

          {/* SECTOR */}
          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500">
              Sector
            </label>

            <select
              value={sectorId}
              onChange={(event) => {
                setSectorId(event.target.value);
                setFunctionId("");
                setReportingLineId("");
                setPage(1);
              }}
              disabled={loadingFilters}
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-[#6689A5] focus:ring-2 focus:ring-[#6689A5]/15 disabled:opacity-60"
            >
              <option value="">All sectors</option>

              {sectors.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.sector_code} - {item.sector_name}
                </option>
              ))}
            </select>
          </div>

          {/* FUNCTION */}
          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500">
              Function
            </label>

            <select
              value={functionId}
              onChange={(event) => {
                setFunctionId(event.target.value);
                setReportingLineId("");
                setPage(1);
              }}
              disabled={loadingFilters}
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-[#6689A5] focus:ring-2 focus:ring-[#6689A5]/15 disabled:opacity-60"
            >
              <option value="">All functions</option>

              {availableFunctions.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.function_code} - {item.function_name}
                </option>
              ))}
            </select>
          </div>

          {/* REPORTING LINE */}
          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500">
              Reporting Line
            </label>

            <select
              value={reportingLineId}
              onChange={(event) => {
                setReportingLineId(event.target.value);
                setPage(1);
              }}
              disabled={loadingFilters}
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-[#6689A5] focus:ring-2 focus:ring-[#6689A5]/15 disabled:opacity-60"
            >
              <option value="">All reporting lines</option>

              {availableLines.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.line_code
                    ? `${item.line_code} - `
                    : ""}
                  {item.line_name}
                </option>
              ))}
            </select>
          </div>

          {/* SEARCH */}
          <div className="sm:col-span-2">
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500">
              Search
            </label>

            <div className="flex gap-2">
              <div className="relative min-w-0 flex-1">
                <Search
                  size={16}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                />

                <input
                  type="text"
                  value={searchInput}
                  onChange={(event) =>
                    setSearchInput(event.target.value)
                  }
                  onKeyDown={(event) => {
                    if (event.key === "Enter") {
                      handleApplySearch();
                    }
                  }}
                  placeholder="Search description, DV number, release ID..."
                  className="w-full rounded-lg border border-slate-200 bg-white py-2.5 pl-9 pr-3 text-sm outline-none focus:border-[#6689A5] focus:ring-2 focus:ring-[#6689A5]/15"
                />
              </div>

              <button
                type="button"
                onClick={handleApplySearch}
                className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg bg-[#6689A5] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#557791]"
              >
                <Filter size={15} />
                Search
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* LEDGER TABLE */}
      <section className="space-y-4">

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-semibold text-slate-800">
              Ledger Entries
            </h2>

            <p className="text-sm text-slate-500">
              Showing page {pagination.page} of {pagination.totalPages}
            </p>
          </div>

          <button
            type="button"
            onClick={fetchLedger}
            disabled={loading}
            className="inline-flex items-center justify-center gap-2 self-start rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm font-medium text-slate-600 transition hover:bg-slate-50 disabled:opacity-50 sm:self-auto"
          >
            <RefreshCw
              size={16}
              className={loading ? "animate-spin" : ""}
            />
            Refresh
          </button>
        </div>

        <SOEDataTable
          columns={columns}
          data={entries}
          loading={loading}
          getRowKey={(item) => item.id}
          emptyMessage="No SOE ledger entries found for the selected filters."
        />

        {/* PAGINATION */}
        <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-3 sm:flex-row sm:items-center sm:justify-between">

          <p className="text-sm text-slate-500">
            {pagination.total > 0 ? (
              <>
                Showing{" "}
                <span className="font-semibold text-slate-700">
                  {(pagination.page - 1) * pagination.limit + 1}
                </span>{" "}
                to{" "}
                <span className="font-semibold text-slate-700">
                  {Math.min(
                    pagination.page * pagination.limit,
                    pagination.total
                  )}
                </span>{" "}
                of{" "}
                <span className="font-semibold text-slate-700">
                  {pagination.total}
                </span>{" "}
                entries
              </>
            ) : (
              "No entries"
            )}
          </p>

          <div className="flex items-center justify-between gap-2 sm:justify-end">

            <button
              type="button"
              onClick={() =>
                setPage((current) =>
                  Math.max(1, current - 1)
                )
              }
              disabled={page <= 1 || loading}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <ChevronLeft size={16} />
              Previous
            </button>

            <span className="px-2 text-sm font-medium text-slate-600">
              {pagination.page} / {pagination.totalPages}
            </span>

            <button
              type="button"
              onClick={() =>
                setPage((current) =>
                  Math.min(
                    pagination.totalPages,
                    current + 1
                  )
                )
              }
              disabled={
                page >= pagination.totalPages || loading
              }
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
            >
              Next
              <ChevronRight size={16} />
            </button>

          </div>
        </div>

        {/* LEDGER NOTE */}
        <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs leading-5 text-slate-500">
          <strong className="text-slate-700">
            Ledger note:
          </strong>{" "}
          Withheld deductions are displayed separately from
          disbursements. Deduction amounts are displayed as positive
          values for easier reading. Trust-liability payments are
          included under Disbursed. This page is read-only and does
          not generate or change SOE entries.
        </div>

      </section>
    </div>
  );
}
