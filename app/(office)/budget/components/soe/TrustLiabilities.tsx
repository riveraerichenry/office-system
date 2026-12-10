
"use client";

import { formatCurrency } from "./SOEUtils";

export type TrustLiabilityRow = {
  reportingLineId: string;
  lineCode: string;
  lineName: string;
  withheldAmount: number;
  paidAmount: number;
  outstandingBalance: number;
};

type Totals = {
  withheldAmount: number;
  paidAmount: number;
  outstandingBalance: number;
};

type Props = {
  data: TrustLiabilityRow[];
  totals: Totals;
  loading: boolean;
};

export default function TrustLiabilities({
  data,
  totals,
  loading,
}: Props) {
  return (
    <div className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
      <div className="border-b border-gray-200 px-5 py-4">
        <h2 className="font-semibold text-gray-900">
          Statement of Trust and Other Liabilities
        </h2>

        <p className="mt-1 text-xs text-gray-500">
          Withheld deductions, other liability deductions, and subsequent payments
        </p>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[800px] text-sm">
          <thead className="bg-gray-50 text-xs uppercase text-gray-500">
            <tr>
              <th className="px-4 py-3 text-left">
                Reporting Line
              </th>

              <th className="px-4 py-3 text-right">
                Total Withheld
              </th>

              <th className="px-4 py-3 text-right">
                Total Paid
              </th>

              <th className="px-4 py-3 text-right">
                Outstanding Balance
              </th>
            </tr>
          </thead>

          <tbody className="divide-y divide-gray-100">
            {loading ? (
              <tr>
                <td
                  colSpan={4}
                  className="px-4 py-12 text-center text-gray-500"
                >
                  Loading liabilities...
                </td>
              </tr>
            ) : data.length === 0 ? (
              <tr>
                <td
                  colSpan={4}
                  className="px-4 py-12 text-center text-gray-500"
                >
                  No liability records found.
                </td>
              </tr>
            ) : (
              data.map((row) => (
                <tr
                  key={row.reportingLineId}
                  className="transition-colors hover:bg-gray-50"
                >
                  <td className="px-4 py-3">
                    <p className="font-semibold text-gray-800">
                      {row.lineName}
                    </p>

                    <p className="mt-1 text-xs text-gray-400">
                      {row.lineCode}
                    </p>
                  </td>

                  <td className="whitespace-nowrap px-4 py-3 text-right">
                    {formatCurrency(row.withheldAmount)}
                  </td>

                  <td className="whitespace-nowrap px-4 py-3 text-right text-green-700">
                    {formatCurrency(row.paidAmount)}
                  </td>

                  <td className="whitespace-nowrap px-4 py-3 text-right font-semibold">
                    {formatCurrency(row.outstandingBalance)}
                  </td>
                </tr>
              ))
            )}
          </tbody>

          {!loading && data.length > 0 && (
            <tfoot className="border-t-2 border-gray-200 bg-gray-50 font-bold">
              <tr>
                <td className="px-4 py-4">
                  GRAND TOTAL
                </td>

                <td className="px-4 py-4 text-right">
                  {formatCurrency(totals.withheldAmount)}
                </td>

                <td className="px-4 py-4 text-right">
                  {formatCurrency(totals.paidAmount)}
                </td>

                <td className="px-4 py-4 text-right">
                  {formatCurrency(totals.outstandingBalance)}
                </td>
              </tr>
            </tfoot>
          )}
        </table>
      </div>
    </div>
  );
}
