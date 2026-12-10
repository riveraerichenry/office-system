
"use client";

import { FileText, RefreshCw } from "lucide-react";

type Props = {
  loading: boolean;
  onRefresh: () => void;
};

export default function SOEHeader({ loading, onRefresh }: Props) {
  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-start gap-3">
        <div className="rounded-xl bg-blue-50 p-3 text-blue-700">
          <FileText size={25} />
        </div>

        <div>
          <h1 className="text-2xl font-bold tracking-tight text-gray-900">
            Statement of Expenditures
          </h1>
          <p className="mt-1 text-sm text-gray-500">
            Monitor released disbursements, deductions, and trust liabilities.
          </p>
        </div>
      </div>

      <button
        type="button"
        onClick={onRefresh}
        disabled={loading}
        className="inline-flex items-center justify-center gap-2 rounded-lg border border-gray-200 bg-white px-4 py-2.5 text-sm font-medium text-gray-700 shadow-sm transition hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50"
      >
        <RefreshCw
          size={16}
          className={loading ? "animate-spin" : ""}
        />
        Refresh Data
      </button>
    </div>
  );
}
