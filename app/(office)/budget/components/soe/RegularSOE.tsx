
"use client";

import { formatCurrency } from "./SOEUtils";

export type RegularSOERow = {
  sectorCode: string;
  sectorName: string;
  functionCode: string;
  functionName: string;
  operatingDisbursements: number;
  withheldDeductions: number;
  trustLiabilityPayments: number;
  netDisbursement: number;
};

type Totals = {
  operatingDisbursements: number;
  withheldDeductions: number;
  trustLiabilityPayments: number;
  netDisbursement: number;
};

type Props = {
  data: RegularSOERow[];
  totals: Totals;
  loading: boolean;
};

export default function RegularSOE({ data, totals, loading }: Props) {
  return (
    <div className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
      <div className="border-b border-gray-200 px-5 py-4">
        <h2 className="font-semibold text-gray-900">
          Regular Statement of Expenditures
        </h2>
        <p className="mt-1 text-xs text-gray-500">
          Summary by sector and function
        </p>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[950px] text-sm">
          <thead className="bg-gray-50 text-xs uppercase tracking-wide text-gray-500">
            <tr>
              <th className="px-4 py-3 text-left">Sector / Function</th>
              <th className="px-4 py-3 text-right">Operating</th>
              <th className="px-4 py-3 text-right">Withheld</th>
              <th className="px-4 py-3 text-right">Trust Payments</th>
              <th className="px-4 py-3 text-right">Net Disbursement</th>
            </tr>
          </thead>

          <tbody className="divide-y divide-gray-100">
            {loading ? (
              <tr>
                <td colSpan={5} className="px-4 py-12 text-center text-gray-500">
                  Loading report...
                </td>
              </tr>
            ) : data.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-4 py-12 text-center">
                  <p className="font-medium text-gray-600">
                    No SOE records found
                  </p>
                  <p className="mt-1 text-xs text-gray-400">
                    Released checks will appear here.
                  </p>
                </td>
              </tr>
            ) : (
              data.map((row, index) => (
                <tr
                  key={`${row.functionCode}-${index}`}
                  className="hover:bg-gray-50"
                >
                  <td className="px-4 py-3">
                    <p className="font-semibold text-gray-800">
                      {row.sectorName}
                    </p>
                    <p className="mt-1 text-xs text-gray-500">
                      {row.functionCode} - {row.functionName}
                    </p>
                  </td>

                  <td className="whitespace-nowrap px-4 py-3 text-right">
                    {formatCurrency(row.operatingDisbursements)}
                  </td>

                  <td className="whitespace-nowrap px-4 py-3 text-right text-orange-700">
                    {formatCurrency(row.withheldDeductions)}
                  </td>

                  <td className="whitespace-nowrap px-4 py-3 text-right text-purple-700">
                    {formatCurrency(row.trustLiabilityPayments)}
                  </td>

                  <td className="whitespace-nowrap px-4 py-3 text-right font-semibold">
                    {formatCurrency(row.netDisbursement)}
                  </td>
                </tr>
              ))
            )}
          </tbody>

          {!loading && data.length > 0 && (
            <tfoot className="border-t-2 border-gray-200 bg-gray-50 font-bold">
              <tr>
                <td className="px-4 py-4">GRAND TOTAL</td>
                <td className="px-4 py-4 text-right">
                  {formatCurrency(totals.operatingDisbursements)}
                </td>
                <td className="px-4 py-4 text-right">
                  {formatCurrency(totals.withheldDeductions)}
                </td>
                <td className="px-4 py-4 text-right">
                  {formatCurrency(totals.trustLiabilityPayments)}
                </td>
                <td className="px-4 py-4 text-right">
                  {formatCurrency(totals.netDisbursement)}
                </td>
              </tr>
            </tfoot>
          )}
        </table>
      </div>
    </div>
  );
}
