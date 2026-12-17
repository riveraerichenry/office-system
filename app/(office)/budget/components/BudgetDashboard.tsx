
"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import BudgetUtilizationByOffice from "./BudgetUtilizationByOffice";
import {
  Wallet,
  Landmark,
  FileText,
  Receipt,
  ChartNoAxesCombined,
  ArrowUpRight,
  CalendarDays,
  ChevronRight,
  CircleDollarSign,
  Clock,
  RefreshCw,
} from "lucide-react";

const formatCurrency = (amount: number) =>
  new Intl.NumberFormat("en-PH", {
    style: "currency",
    currency: "PHP",
    minimumFractionDigits: 2,
  }).format(amount);

type AppropriationRow = {
  adjusted_amount?: number | string;
};

type AllotmentAppropriationRow = {
  total_release?: number | string;
  special_release?: number | string;
  previous_allotment?: number | string;
  current_allotment?: number | string;
};

type ApiResponse<T> = {
  success?: boolean;
  message?: string;
  data?: T;
};

type AllotmentApiResponse = {
  success?: boolean;
  message?: string;
  appropriations?: AllotmentAppropriationRow[];
  allotments?: unknown[];
};

type DashboardData = {
  totalAppropriation: number;
  totalAllotment: number;
  regularAllotment: number;
  specialAllotment: number;
};

const quickActions = [
  {
    title: "New Appropriation",
    description: "Create budget appropriation",
    icon: Landmark,
    href: "/budget/appropriations",
  },
  {
    title: "Create OBR",
    description: "Register an obligation request",
    icon: FileText,
    href: "/budget/obligations",
  },
  {
    title: "Create DV",
    description: "Prepare disbursement voucher",
    icon: Receipt,
    href: "/budget/disbursement_vouchers",
  },
  {
    title: "View Reports",
    description: "Review budget performance",
    icon: ChartNoAxesCombined,
    href: "/budget/reports",
  },
];

async function parseApiResponse<T>(response: Response): Promise<T> {
  const contentType = response.headers.get("content-type");

  if (!contentType?.includes("application/json")) {
    throw new Error(
      `The API returned a non-JSON response (${response.status}). Check the API route URL.`
    );
  }

  const result = await response.json();

  if (!response.ok) {
    throw new Error(
      result?.message || `Request failed with status ${response.status}`
    );
  }

  if (result?.success === false) {
    throw new Error(result.message || "API request failed.");
  }

  return result as T;
}

export default function BudgetDashboard() {
  const currentYear = new Date().getFullYear();

  const [dashboardData, setDashboardData] = useState<DashboardData>({
    totalAppropriation: 0,
    totalAllotment: 0,
    regularAllotment: 0,
    specialAllotment: 0,
  });

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const fetchDashboardData = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const [appropriationResponse, allotmentResponse] = await Promise.all([
        fetch(
          `/budget/api/appropriations?fiscal_year=${currentYear}`,
          { cache: "no-store" }
        ),
        fetch(
          `/budget/api/allotments?fiscal_year=${currentYear}&quarter=4`,
          { cache: "no-store" }
        ),
      ]);

      const [appropriationResult, allotmentResult] = await Promise.all([
        parseApiResponse<ApiResponse<AppropriationRow[]>>(
          appropriationResponse
        ),
        parseApiResponse<AllotmentApiResponse>(allotmentResponse),
      ]);

      const appropriationRows = Array.isArray(appropriationResult.data)
        ? appropriationResult.data
        : [];

      const allotmentRows = Array.isArray(allotmentResult.appropriations)
        ? allotmentResult.appropriations
        : [];

      // Total adjusted appropriations for the current fiscal year.
      const totalAppropriation = appropriationRows.reduce(
        (total, row) => total + Number(row.adjusted_amount || 0),
        0
      );

      // Total posted allotments for the current fiscal year.
      const totalAllotment = allotmentRows.reduce(
        (total, row) => total + Number(row.total_release || 0),
        0
      );

      // Regular allotments = total allotment less special releases.
      const specialAllotment = allotmentRows.reduce(
        (total, row) => total + Number(row.special_release || 0),
        0
      );

      const regularAllotment = totalAllotment - specialAllotment;

      setDashboardData({
        totalAppropriation,
        totalAllotment,
        regularAllotment,
        specialAllotment,
      });
    } catch (err) {
      console.error("Dashboard Loading Error:", err);

      setError(
        err instanceof Error
          ? err.message
          : "Unable to load budget dashboard data."
      );
    } finally {
      setLoading(false);
    }
  }, [currentYear]);

  useEffect(() => {
    fetchDashboardData();
  }, [fetchDashboardData]);

  const {
    totalAppropriation,
    totalAllotment,
    regularAllotment,
    specialAllotment,
  } = dashboardData;

  const availableAppropriation =
    totalAppropriation - totalAllotment;

  const budgetCards = [
    {
      title: "Total Appropriations",
      amount: totalAppropriation,
      description: `Approved budget for FY ${currentYear}`,
      icon: Landmark,
    },
    {
      title: "Total Allotments",
      amount: totalAllotment,
      description: `Posted releases for FY ${currentYear}`,
      icon: Wallet,
    },
    {
      title: "Total Obligations",
      amount: null,
      description: "Connect obligation data",
      icon: FileText,
    },
    {
      title: "Total Disbursements",
      amount: null,
      description: "Connect disbursement data",
      icon: Receipt,
    },
  ];

  return (
    <div className="min-h-screen bg-[#F5F7F9] p-4 md:p-6 lg:p-8">
      {/* PAGE HEADER */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-800">
            Budget Dashboard
          </h1>

          <p className="mt-1 text-sm text-slate-500">
            Monitor appropriations, allotments, obligations and disbursements.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-2 rounded-md border border-[#D5DCE3] bg-white px-3 py-2 text-sm text-slate-600">
            <CalendarDays size={16} />
            Fiscal Year {currentYear}
          </div>

          <button
            type="button"
            onClick={fetchDashboardData}
            disabled={loading}
            className="flex items-center gap-2 rounded-md border border-[#D5DCE3] bg-white px-3 py-2 text-sm text-slate-600 transition hover:bg-slate-50 disabled:opacity-50"
          >
            <RefreshCw
              size={15}
              className={loading ? "animate-spin" : ""}
            />
            Refresh
          </button>
        </div>
      </div>

      {/* ERROR MESSAGE */}
      {error && (
        <div className="mb-5 rounded-lg border border-red-200 bg-red-50 p-4">
          <p className="text-sm font-medium text-red-700">
            Unable to load appropriation and allotment data.
          </p>

          <p className="mt-1 text-xs text-red-600">{error}</p>

          <button
            type="button"
            onClick={fetchDashboardData}
            className="mt-3 text-xs font-semibold text-red-700 underline"
          >
            Try again
          </button>
        </div>
      )}

      {/* BUDGET UTILIZATION BY OFFICE */}
      <div className="mb-6 grid grid-cols-1 gap-4 xl:grid-cols-12">
        <div className="min-w-0 xl:col-span-4">
          <BudgetUtilizationByOffice />
        </div>
      </div>

      {/* SUMMARY CARDS */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {budgetCards.map((card, index) => {
          const Icon = card.icon;

          return (
            <div
              key={card.title}
              className="rounded-lg border border-[#DCE3E9] bg-white p-5"
            >
              <div className="flex items-start justify-between">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-slate-500">
                    {card.title}
                  </p>

                  <h2 className="mt-3 text-xl font-semibold text-slate-800">
                    {loading && index < 2
                      ? "Loading..."
                      : card.amount !== null
                        ? formatCurrency(card.amount)
                        : "—"}
                  </h2>

                  {index < 2 && (
                    <p className="mt-1 text-xs font-medium text-[#6689A5]">
                      FY {currentYear}
                    </p>
                  )}
                </div>

                <div className="rounded-md bg-[#EAF1F6] p-3 text-[#6689A5]">
                  <Icon size={21} />
                </div>
              </div>

              <div className="mt-4 border-t border-slate-100 pt-3">
                <span className="text-xs text-slate-500">
                  {card.description}
                </span>
              </div>
            </div>
          );
        })}
      </div>

      {/* ALLOTMENT BREAKDOWN */}
      <div className="mt-6 grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="rounded-lg border border-[#DCE3E9] bg-white p-5">
          <div className="flex items-center gap-2 text-sm text-slate-500">
            <CircleDollarSign size={18} />
            Available Appropriation
          </div>

          <h2 className="mt-3 text-2xl font-semibold text-slate-800">
            {loading ? "Loading..." : formatCurrency(availableAppropriation)}
          </h2>

          <p className="mt-2 text-xs text-slate-500">
            FY {currentYear} appropriation less allotments
          </p>
        </div>

        <div className="rounded-lg border border-[#DCE3E9] bg-white p-5">
          <div className="flex items-center gap-2 text-sm text-slate-500">
            <Wallet size={18} />
            Regular Allotments
          </div>

          <h2 className="mt-3 text-2xl font-semibold text-slate-800">
            {loading ? "Loading..." : formatCurrency(regularAllotment)}
          </h2>

          <p className="mt-2 text-xs text-slate-500">
            Regular releases for FY {currentYear}
          </p>
        </div>

        <div className="rounded-lg border border-[#DCE3E9] bg-white p-5">
          <div className="flex items-center gap-2 text-sm text-slate-500">
            <Landmark size={18} />
            Special Allotments
          </div>

          <h2 className="mt-3 text-2xl font-semibold text-slate-800">
            {loading ? "Loading..." : formatCurrency(specialAllotment)}
          </h2>

          <p className="mt-2 text-xs text-slate-500">
            Special releases for FY {currentYear}
          </p>
        </div>
      </div>

      {/* ALLOCATION SUMMARY */}
      <div className="mt-6 rounded-lg border border-[#DCE3E9] bg-white p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-semibold text-slate-800">
              Appropriation Allocation
            </h2>

            <p className="mt-1 text-xs text-slate-500">
              Allotment utilization for FY {currentYear}
            </p>
          </div>

          <span className="rounded-md bg-[#EAF1F6] px-3 py-1.5 text-xs font-medium text-[#6689A5]">
            FY {currentYear}
          </span>
        </div>

        <div className="mb-2 flex items-center justify-between text-sm">
          <span className="text-slate-500">Total Appropriation</span>

          <span className="font-semibold text-slate-700">
            {loading ? "Loading..." : formatCurrency(totalAppropriation)}
          </span>
        </div>

        <div className="mb-4 h-3 overflow-hidden rounded-full bg-slate-100">
          <div
            className="h-full rounded-full bg-[#6689A5] transition-all duration-500"
            style={{
              width: `${
                totalAppropriation > 0
                  ? Math.min(
                      (totalAllotment / totalAppropriation) * 100,
                      100
                    )
                  : 0
              }%`,
            }}
          />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <p className="text-xs text-slate-500">Total Allotments</p>
            <p className="mt-1 font-semibold text-slate-800">
              {loading ? "Loading..." : formatCurrency(totalAllotment)}
            </p>
          </div>

          <div>
            <p className="text-xs text-slate-500">Allocation Percentage</p>
            <p className="mt-1 font-semibold text-slate-800">
              {loading
                ? "Loading..."
                : totalAppropriation > 0
                  ? `${(
                      (totalAllotment / totalAppropriation) *
                      100
                    ).toFixed(2)}%`
                  : "0.00%"}
            </p>
          </div>
        </div>
      </div>

      {/* QUICK ACTIONS */}
      <div className="mt-7">
        <div className="mb-4">
          <h2 className="text-base font-semibold text-slate-800">
            Quick Actions
          </h2>

          <p className="mt-1 text-sm text-slate-500">
            Common budget management transactions.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {quickActions.map((action) => {
            const Icon = action.icon;

            return (
              <Link
                key={action.title}
                href={action.href}
                className="group flex items-center gap-3 rounded-lg border border-[#DCE3E9] bg-white p-4 transition hover:border-[#91AEC4] hover:bg-[#F9FBFC]"
              >
                <div className="rounded-md bg-[#EAF1F6] p-3 text-[#6689A5]">
                  <Icon size={21} />
                </div>

                <div className="min-w-0 flex-1">
                  <h3 className="text-sm font-semibold text-slate-700">
                    {action.title}
                  </h3>

                  <p className="mt-1 text-xs text-slate-500">
                    {action.description}
                  </p>
                </div>

                <ChevronRight
                  size={17}
                  className="text-slate-400 transition group-hover:translate-x-1"
                />
              </Link>
            );
          })}
        </div>
      </div>

      {/* LOWER DASHBOARD */}
      <div className="mt-7 grid grid-cols-1 gap-5 xl:grid-cols-5">
        <div className="overflow-hidden rounded-lg border border-[#DCE3E9] bg-white xl:col-span-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 p-5">
            <div>
              <h2 className="font-semibold text-slate-800">
                Budget Data Summary
              </h2>

              <p className="mt-1 text-xs text-slate-500">
                Current fiscal year appropriation and allotment records.
              </p>
            </div>

            <span className="flex items-center gap-2 text-xs font-medium text-[#6689A5]">
              <CalendarDays size={14} />
              FY {currentYear}
            </span>
          </div>

          <div className="grid grid-cols-1 divide-y divide-slate-100 sm:grid-cols-2 sm:divide-x sm:divide-y-0">
            <div className="p-5">
              <p className="text-xs text-slate-500">
                Total Adjusted Appropriations
              </p>

              <p className="mt-2 text-lg font-semibold text-slate-800">
                {loading ? "Loading..." : formatCurrency(totalAppropriation)}
              </p>
            </div>

            <div className="p-5">
              <p className="text-xs text-slate-500">
                Total Posted Allotments
              </p>

              <p className="mt-2 text-lg font-semibold text-slate-800">
                {loading ? "Loading..." : formatCurrency(totalAllotment)}
              </p>
            </div>
          </div>

          <div className="border-t border-slate-100 px-5 py-3 text-xs text-slate-400">
            Data is filtered by fiscal year {currentYear}. Only posted
            allotment releases are included.
          </div>
        </div>
      </div>
    </div>
  );
}
