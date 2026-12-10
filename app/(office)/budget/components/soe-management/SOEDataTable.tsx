
"use client";

import { ReactNode } from "react";

export type SOEColumn<T> = {
  key: string;
  label: string;
  render: (row: T) => ReactNode;
  className?: string;
};

type Props<T> = {
  columns: SOEColumn<T>[];
  data: T[];
  loading?: boolean;
  emptyMessage?: string;
  getRowKey: (row: T) => string;
};

export default function SOEDataTable<T>({
  columns,
  data,
  loading = false,
  emptyMessage = "No records found.",
  getRowKey,
}: Props<T>) {
  if (loading) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-10 text-center">
        <div className="mx-auto h-7 w-7 animate-spin rounded-full border-2 border-slate-200 border-t-[#6689A5]" />
        <p className="mt-3 text-sm text-slate-500">Loading records...</p>
      </div>
    );
  }

  if (data.length === 0) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white px-5 py-12 text-center">
        <p className="font-medium text-slate-700">{emptyMessage}</p>
        <p className="mt-1 text-sm text-slate-400">
          Try changing your search or add a new record.
        </p>
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
      {/* Desktop table */}
      <div className="hidden overflow-x-auto md:block">
        <table className="w-full min-w-[700px] text-left text-sm">
          <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
            <tr>
              {columns.map((column) => (
                <th
                  key={column.key}
                  className={`px-5 py-3.5 font-semibold ${column.className ?? ""}`}
                >
                  {column.label}
                </th>
              ))}
            </tr>
          </thead>

          <tbody className="divide-y divide-slate-100">
            {data.map((row) => (
              <tr
                key={getRowKey(row)}
                className="transition hover:bg-slate-50/70"
              >
                {columns.map((column) => (
                  <td
                    key={column.key}
                    className={`px-5 py-4 text-slate-700 ${column.className ?? ""}`}
                  >
                    {column.render(row)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Mobile cards */}
      <div className="divide-y divide-slate-100 md:hidden">
        {data.map((row) => (
          <div key={getRowKey(row)} className="space-y-3 p-4">
            {columns.map((column, index) => (
              <div
                key={column.key}
                className={`flex items-start justify-between gap-4 ${
                  index === 0 ? "pb-1" : ""
                }`}
              >
                <span className="shrink-0 text-xs font-semibold uppercase tracking-wide text-slate-400">
                  {column.label}
                </span>
                <div className="min-w-0 text-right text-sm text-slate-700">
                  {column.render(row)}
                </div>
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
