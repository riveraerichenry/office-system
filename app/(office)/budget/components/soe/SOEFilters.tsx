
"use client";

import { CalendarDays, Filter } from "lucide-react";
import { MONTHS } from "./SOEUtils";

type Props = {
  year: number;
  month: string;
  onYearChange: (value: number) => void;
  onMonthChange: (value: string) => void;
};

export default function SOEFilters({
  year,
  month,
  onYearChange,
  onMonthChange,
}: Props) {
  const currentYear = new Date().getFullYear();

  const years = Array.from(
    { length: 7 },
    (_, index) => currentYear - 3 + index
  );

  return (
    <div className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end">
        <div className="flex items-center gap-2 text-sm font-semibold text-gray-700">
          <Filter size={17} />
          Report Filters
        </div>

        <div className="grid flex-1 grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-gray-500">
              Fiscal Year
            </label>

            <div className="relative">
              <CalendarDays
                size={16}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
              />

              <select
                value={year}
                onChange={(e) => onYearChange(Number(e.target.value))}
                className="w-full rounded-lg border border-gray-200 bg-white py-2.5 pl-9 pr-3 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
              >
                {years.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-gray-500">
              Month
            </label>

            <select
              value={month}
              onChange={(e) => onMonthChange(e.target.value)}
              className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
            >
              {MONTHS.map((item) => (
                <option key={item.value} value={item.value}>
                  {item.label}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>
    </div>
  );
}
