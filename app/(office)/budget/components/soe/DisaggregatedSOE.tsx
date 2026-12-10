
"use client";

import { formatCurrency } from "./SOEUtils";

export type DisaggregatedRow = {
  sectorCode: string;
  sectorName: string;

  functionCode: string;
  functionName: string;

  officeCode: string | null;
  officeName: string | null;

  subOfficeCode: string | null;
  subOfficeName: string | null;

  categoryCode: string | null;
  categoryName: string | null;

  accountCode: string | null;
  accountName: string | null;

  ps: number;
  mooe: number;
  co: number;

  withheldDeductions: number;
  trustLiabilityPayments: number;
  netDisbursement: number;
};

type Props = {
  data: DisaggregatedRow[];
  loading: boolean;
};

export default function DisaggregatedSOE({
  data,
  loading,
}: Props) {
  const totals = data.reduce(
    (acc, row) => {
      acc.ps += Number(row.ps || 0);
      acc.mooe += Number(row.mooe || 0);
      acc.co += Number(row.co || 0);

      acc.operating +=
        Number(row.ps || 0) +
        Number(row.mooe || 0) +
        Number(row.co || 0);

      acc.withheld += Number(row.withheldDeductions || 0);
      acc.trust += Number(row.trustLiabilityPayments || 0);
      acc.net += Number(row.netDisbursement || 0);

      return acc;
    },
    {
      ps: 0,
      mooe: 0,
      co: 0,
      operating: 0,
      withheld: 0,
      trust: 0,
      net: 0,
    }
  );

  return (
    <div className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
      {/* HEADER */}
      <div className="flex flex-col gap-2 border-b border-gray-200 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-semibold text-gray-900">
            Disaggregated Statement of Expenditures
          </h2>

          <p className="mt-1 text-xs text-gray-500">
            Expenditure breakdown by office, sub-office, and expense
            account
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <span className="rounded-md bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-700">
            PS
          </span>

          <span className="rounded-md bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700">
            MOOE
          </span>

          <span className="rounded-md bg-purple-50 px-3 py-1.5 text-xs font-semibold text-purple-700">
            CO
          </span>
        </div>
      </div>

      {/* SUMMARY */}
      {!loading && data.length > 0 && (
        <div className="grid grid-cols-2 gap-3 border-b border-gray-200 bg-gray-50 p-4 sm:grid-cols-3 lg:grid-cols-6">
          <SummaryItem
            label="Personal Services"
            value={totals.ps}
          />

          <SummaryItem
            label="MOOE"
            value={totals.mooe}
          />

          <SummaryItem
            label="Capital Outlay"
            value={totals.co}
          />

          <SummaryItem
            label="Operating Total"
            value={totals.operating}
          />

          <SummaryItem
            label="Withheld Deductions"
            value={totals.withheld}
          />

          <SummaryItem
            label="Net Disbursement"
            value={totals.net}
          />
        </div>
      )}

      {/* TABLE */}
      <div className="overflow-x-auto">
        <table className="w-full min-w-[1450px] border-collapse text-sm">
          <thead>
            <tr className="bg-gray-50 text-xs uppercase tracking-wide text-gray-500">
              <th
                rowSpan={2}
                className="sticky left-0 z-20 min-w-[300px] border-b border-r border-gray-200 bg-gray-50 px-4 py-3 text-left"
              >
                Office / Expense Account
              </th>

              <th
                colSpan={4}
                className="border-b border-gray-200 bg-blue-50 px-4 py-2 text-center text-blue-800"
              >
                Operating Disbursements
              </th>

              <th
                rowSpan={2}
                className="border-b border-gray-200 px-4 py-3 text-right"
              >
                Withheld
              </th>

              <th
                rowSpan={2}
                className="border-b border-gray-200 px-4 py-3 text-right"
              >
                Trust Payments
              </th>

              <th
                rowSpan={2}
                className="border-b border-gray-200 px-4 py-3 text-right"
              >
                Net Disbursement
              </th>
            </tr>

            <tr className="bg-gray-50 text-xs font-semibold uppercase text-gray-600">
              <th className="border-b border-gray-200 px-4 py-3 text-right text-blue-700">
                PS
              </th>

              <th className="border-b border-gray-200 px-4 py-3 text-right text-emerald-700">
                MOOE
              </th>

              <th className="border-b border-gray-200 px-4 py-3 text-right text-purple-700">
                CO
              </th>

              <th className="border-b border-gray-200 px-4 py-3 text-right font-bold text-gray-800">
                Total
              </th>
            </tr>
          </thead>

          <tbody className="divide-y divide-gray-100">
            {loading ? (
              <tr>
                <td
                  colSpan={8}
                  className="px-4 py-14 text-center text-gray-500"
                >
                  <div className="flex items-center justify-center gap-2">
                    <span className="h-4 w-4 animate-spin rounded-full border-2 border-gray-300 border-t-blue-600" />
                    Loading disaggregated report...
                  </div>
                </td>
              </tr>
            ) : data.length === 0 ? (
              <tr>
                <td
                  colSpan={8}
                  className="px-4 py-14 text-center text-gray-500"
                >
                  <p className="font-medium text-gray-700">
                    No disaggregated SOE records found.
                  </p>

                  <p className="mt-1 text-xs">
                    Try selecting another fiscal year or month.
                  </p>
                </td>
              </tr>
            ) : (
              data.map((row, index) => {
                const operatingTotal =
                  Number(row.ps || 0) +
                  Number(row.mooe || 0) +
                  Number(row.co || 0);

                return (
                  <tr
                    key={[
                      row.officeCode,
                      row.subOfficeCode,
                      row.accountCode,
                      row.accountName,
                      row.categoryCode,
                      index,
                    ].join("-")}
                    className="transition-colors hover:bg-gray-50"
                  >
                    {/* OFFICE / ACCOUNT */}
                    <td className="sticky left-0 z-10 border-r border-gray-100 bg-white px-4 py-3">
                      <p className="font-semibold text-gray-800">
                        {row.officeName || row.sectorName || "Unassigned"}
                      </p>

                      <p className="mt-1 text-xs text-gray-500">
                        {row.officeCode || row.sectorCode || ""}
                      </p>

                      {row.subOfficeName && (
                        <p className="mt-1 pl-3 text-xs text-gray-500">
                          ↳ {row.subOfficeName}
                          {row.subOfficeCode
                            ? ` (${row.subOfficeCode})`
                            : ""}
                        </p>
                      )}

                      {(row.accountCode || row.accountName) && (
                        <div className="mt-2 border-l-2 border-gray-200 pl-3">
                          <p className="text-xs font-medium text-gray-700">
                            {row.accountCode || ""}
                          </p>

                          <p className="mt-0.5 text-xs text-gray-500">
                            {row.accountName || ""}
                          </p>

                          {row.categoryCode && (
                            <span className="mt-1 inline-flex rounded bg-gray-100 px-1.5 py-0.5 text-[10px] font-semibold text-gray-600">
                              {row.categoryCode}
                            </span>
                          )}
                        </div>
                      )}
                    </td>

                    {/* PS */}
                    <td className="whitespace-nowrap px-4 py-3 text-right tabular-nums">
                      {Number(row.ps) !== 0
                        ? formatCurrency(row.ps)
                        : "—"}
                    </td>

                    {/* MOOE */}
                    <td className="whitespace-nowrap px-4 py-3 text-right tabular-nums">
                      {Number(row.mooe) !== 0
                        ? formatCurrency(row.mooe)
                        : "—"}
                    </td>

                    {/* CO */}
                    <td className="whitespace-nowrap px-4 py-3 text-right tabular-nums">
                      {Number(row.co) !== 0
                        ? formatCurrency(row.co)
                        : "—"}
                    </td>

                    {/* OPERATING TOTAL */}
                    <td className="whitespace-nowrap bg-gray-50 px-4 py-3 text-right font-semibold tabular-nums">
                      {formatCurrency(operatingTotal)}
                    </td>

                    {/* WITHHELD */}
                    <td className="whitespace-nowrap px-4 py-3 text-right text-orange-700 tabular-nums">
                      {Number(row.withheldDeductions) !== 0
                        ? formatCurrency(row.withheldDeductions)
                        : "—"}
                    </td>

                    {/* TRUST */}
                    <td className="whitespace-nowrap px-4 py-3 text-right text-purple-700 tabular-nums">
                      {Number(row.trustLiabilityPayments) !== 0
                        ? formatCurrency(row.trustLiabilityPayments)
                        : "—"}
                    </td>

                    {/* NET */}
                    <td className="whitespace-nowrap px-4 py-3 text-right font-bold text-gray-900 tabular-nums">
                      {formatCurrency(row.netDisbursement)}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>

          {/* GRAND TOTAL */}
          {!loading && data.length > 0 && (
            <tfoot>
              <tr className="border-t-2 border-gray-300 bg-gray-100 font-bold text-gray-900">
                <td className="sticky left-0 z-10 border-r border-gray-200 bg-gray-100 px-4 py-4">
                  GRAND TOTAL
                </td>

                <td className="whitespace-nowrap px-4 py-4 text-right tabular-nums">
                  {formatCurrency(totals.ps)}
                </td>

                <td className="whitespace-nowrap px-4 py-4 text-right tabular-nums">
                  {formatCurrency(totals.mooe)}
                </td>

                <td className="whitespace-nowrap px-4 py-4 text-right tabular-nums">
                  {formatCurrency(totals.co)}
                </td>

                <td className="whitespace-nowrap px-4 py-4 text-right tabular-nums">
                  {formatCurrency(totals.operating)}
                </td>

                <td className="whitespace-nowrap px-4 py-4 text-right tabular-nums text-orange-700">
                  {formatCurrency(totals.withheld)}
                </td>

                <td className="whitespace-nowrap px-4 py-4 text-right tabular-nums text-purple-700">
                  {formatCurrency(totals.trust)}
                </td>

                <td className="whitespace-nowrap px-4 py-4 text-right tabular-nums">
                  {formatCurrency(totals.net)}
                </td>
              </tr>
            </tfoot>
          )}
        </table>
      </div>

      {/* FOOTER */}
      <div className="border-t border-gray-200 bg-gray-50 px-4 py-3">
        <p className="text-xs text-gray-500">
          PS = Personal Services | MOOE = Maintenance and Other
          Operating Expenses | CO = Capital Outlay
        </p>
      </div>
    </div>
  );
}

function SummaryItem({
  label,
  value,
}: {
  label: string;
  value: number;
}) {
  return (
    <div className="rounded-lg border border-gray-200 bg-white p-3">
      <p className="text-[11px] font-medium uppercase tracking-wide text-gray-500">
        {label}
      </p>

      <p className="mt-1 text-sm font-bold text-gray-900">
        {formatCurrency(value)}
      </p>
    </div>
  );
}
