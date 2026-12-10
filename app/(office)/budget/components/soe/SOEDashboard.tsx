
"use client";

import { useCallback, useEffect, useState } from "react";

import SOEHeader from "./SOEHeader";
import SOEFilters from "./SOEFilters";
import SOESummaryCards, {
  SummaryData,
} from "./SOESummaryCards";
import SOEReportTabs, { SOETab } from "./SOEReportTabs";

import RegularSOE, { RegularSOERow } from "./RegularSOE";
import DisaggregatedSOE, {
  DisaggregatedRow,
} from "./DisaggregatedSOE";
import TrustLiabilities, {
  TrustLiabilityRow,
} from "./TrustLiabilities";

import { getCurrentYear } from "./SOEUtils";

type RegularTotals = {
  operatingDisbursements: number;
  withheldDeductions: number;
  trustLiabilityPayments: number;
  netDisbursement: number;
};

type TrustTotals = {
  withheldAmount: number;
  paidAmount: number;
  outstandingBalance: number;
};

type ReportResult = {
  success: boolean;
  data?: any;
  totals?: any;
  message?: string;
};

type FetchReportResult = {
  ok: boolean;
  result: ReportResult | null;
  error?: string;
};

const emptySummary: SummaryData = {
  releasedChecks: 0,
  operatingEntries: 0,
  operatingDisbursements: 0,
  withheldDeductions: 0,
  trustLiabilityPayments: 0,
  netDisbursement: 0,
  totalEntries: 0,
};

const emptyRegularTotals: RegularTotals = {
  operatingDisbursements: 0,
  withheldDeductions: 0,
  trustLiabilityPayments: 0,
  netDisbursement: 0,
};

const emptyTrustTotals: TrustTotals = {
  withheldAmount: 0,
  paidAmount: 0,
  outstandingBalance: 0,
};

/**
 * Fetches one report independently.
 * A failure in one API will not prevent other reports from loading.
 */
async function fetchReport(url: string): Promise<FetchReportResult> {
  try {
    const response = await fetch(url, {
      cache: "no-store",
    });

    const result: ReportResult | null = await response
      .json()
      .catch(() => null);

    if (!response.ok) {
      return {
        ok: false,
        result,
        error:
          result?.message ||
          `Request failed with status ${response.status}.`,
      };
    }

    if (!result?.success) {
      return {
        ok: false,
        result,
        error:
          result?.message ||
          "The server returned an unsuccessful response.",
      };
    }

    return {
      ok: true,
      result,
    };
  } catch (error) {
    console.error(`SOE API Error (${url}):`, error);

    return {
      ok: false,
      result: null,
      error:
        error instanceof Error
          ? error.message
          : "Unable to connect to the server.",
    };
  }
}

export default function SOEDashboard() {
  const [year, setYear] = useState(getCurrentYear());
  const [month, setMonth] = useState("");

  const [activeTab, setActiveTab] = useState<SOETab>("regular");

  const [summary, setSummary] = useState<SummaryData>(emptySummary);

  const [regularData, setRegularData] = useState<RegularSOERow[]>([]);
  const [regularTotals, setRegularTotals] =
    useState<RegularTotals>(emptyRegularTotals);

  const [disaggregatedData, setDisaggregatedData] =
    useState<DisaggregatedRow[]>([]);

  const [trustData, setTrustData] = useState<TrustLiabilityRow[]>([]);
  const [trustTotals, setTrustTotals] =
    useState<TrustTotals>(emptyTrustTotals);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const loadReports = useCallback(async () => {
    setLoading(true);
    setError("");

    const query = new URLSearchParams({
      year: String(year),
    });

    if (month) {
      query.set("month", month);
    }

    try {
      /**
       * Fetch all reports independently.
       * One failed request will not cancel the others.
       */
      const [
        summaryResponse,
        regularResponse,
        disaggregatedResponse,
        trustResponse,
      ] = await Promise.all([
        fetchReport(
          `/budget/api/soe/summary?${query.toString()}`
        ),
        fetchReport(
          `/budget/api/soe/regular?${query.toString()}`
        ),
        fetchReport(
          `/budget/api/soe/disaggregated?${query.toString()}`
        ),
        fetchReport(
          "/budget/api/soe/trust-liabilities"
        ),
      ]);

      const failedReports: string[] = [];

      // SUMMARY
      if (summaryResponse.ok && summaryResponse.result) {
        setSummary({
          ...emptySummary,
          ...(summaryResponse.result.data || {}),
        });
      } else {
        setSummary(emptySummary);
        failedReports.push("Summary");

        console.error(
          "SOE Summary failed:",
          summaryResponse.error
        );
      }

      // REGULAR SOE
      if (regularResponse.ok && regularResponse.result) {
        setRegularData(
          Array.isArray(regularResponse.result.data)
            ? regularResponse.result.data
            : []
        );

        setRegularTotals({
          ...emptyRegularTotals,
          ...(regularResponse.result.totals || {}),
        });
      } else {
        setRegularData([]);
        setRegularTotals(emptyRegularTotals);
        failedReports.push("Regular SOE");

        console.error(
          "SOE Regular failed:",
          regularResponse.error
        );
      }

      // DISAGGREGATED SOE
      if (
        disaggregatedResponse.ok &&
        disaggregatedResponse.result
      ) {
        const rows = Array.isArray(
          disaggregatedResponse.result.data
        )
          ? disaggregatedResponse.result.data
          : [];

        setDisaggregatedData(rows);

        console.log(
          "DISAGGREGATED SOE DATA:",
          rows
        );

        console.table(
          rows.map((row: DisaggregatedRow) => ({
            sector: row.sectorName,
            office: row.officeName,
            subOffice: row.subOfficeName,
            category: row.categoryCode,
            account: row.accountName,
            PS: row.ps,
            MOOE: row.mooe,
            CO: row.co,
            withheldDeductions: row.withheldDeductions,
            trustLiabilityPayments: row.trustLiabilityPayments,
            netDisbursement: row.netDisbursement,
          }))
        );
      } else {
        setDisaggregatedData([]);
        failedReports.push("Disaggregated SOE");

        console.error(
          "SOE Disaggregated failed:",
          disaggregatedResponse.error
        );
      }

      // TRUST LIABILITIES
      if (trustResponse.ok && trustResponse.result) {
        setTrustData(
          Array.isArray(trustResponse.result.data)
            ? trustResponse.result.data
            : []
        );

        setTrustTotals({
          ...emptyTrustTotals,
          ...(trustResponse.result.totals || {}),
        });
      } else {
        setTrustData([]);
        setTrustTotals(emptyTrustTotals);
        failedReports.push("Trust Liabilities");

        console.error(
          "SOE Trust Liabilities failed:",
          trustResponse.error
        );
      }

      // REPORT STATUS
      if (failedReports.length > 0) {
        setError(
          `Some reports could not be loaded: ${failedReports.join(
            ", "
          )}. Successfully loaded reports remain available.`
        );
      }
    } catch (err) {
      console.error("SOE Dashboard Error:", err);

      setError(
        err instanceof Error
          ? err.message
          : "Unable to load SOE reports."
      );
    } finally {
      setLoading(false);
    }
  }, [year, month]);

  useEffect(() => {
    loadReports();
  }, [loadReports]);

  return (
    <div className="space-y-6">
      <SOEHeader
        loading={loading}
        onRefresh={loadReports}
      />

      <SOEFilters
        year={year}
        month={month}
        onYearChange={setYear}
        onMonthChange={setMonth}
      />

      {error && (
        <div
          role="alert"
          className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800"
        >
          {error}
        </div>
      )}

      <SOESummaryCards
        data={summary}
        loading={loading}
      />

      <SOEReportTabs
        activeTab={activeTab}
        onChange={setActiveTab}
      />

      {activeTab === "regular" && (
        <RegularSOE
          data={regularData}
          totals={regularTotals}
          loading={loading}
        />
      )}

      {activeTab === "disaggregated" && (
        <DisaggregatedSOE
          data={disaggregatedData}
          loading={loading}
        />
      )}

      {activeTab === "trust" && (
        <>
          <div className="rounded-lg border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-blue-800">
            Trust liability balances are cumulative and are not
            filtered by the selected fiscal year or month.
          </div>

          <TrustLiabilities
            data={trustData}
            totals={trustTotals}
            loading={loading}
          />
        </>
      )}
    </div>
  );
}
