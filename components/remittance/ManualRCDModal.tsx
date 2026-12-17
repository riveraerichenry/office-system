
"use client";

import { useEffect, useState } from "react";
import {
  X,
  Save,
  Loader2,
  ChevronDown,
  Check,
  RefreshCw,
} from "lucide-react";

type FundSource = {
  id: string;
  fundCode: string;
  fundName: string;
  acronym: string | null;
};

type Collector = {
  id: string;
  full_name: string;
};

type Props = {
  open: boolean;
  fundSources: FundSource[];
  onClose: () => void;
  onCreated: () => void;
};

const today = () => {
  const date = new Date();
  const local = new Date(
    date.getTime() - date.getTimezoneOffset() * 60000
  );

  return local.toISOString().slice(0, 10);
};

const formatCurrency = (amount: number) =>
  new Intl.NumberFormat("en-PH", {
    style: "currency",
    currency: "PHP",
    minimumFractionDigits: 2,
  }).format(amount);

export default function ManualRCDModal({
  open,
  fundSources = [],
  onClose,
  onCreated,
}: Props) {
  const [reportNo, setReportNo] = useState("");
  const [reportDate, setReportDate] = useState(today());
  const [fundSourceId, setFundSourceId] = useState("");
  const [collectorId, setCollectorId] = useState("");
  const [dateFrom, setDateFrom] = useState(today());
  const [dateTo, setDateTo] = useState(today());
  const [totalCollection, setTotalCollection] = useState("");

  const [collectors, setCollectors] = useState<Collector[]>([]);
  const [loadingCollectors, setLoadingCollectors] = useState(false);
  const [collectorError, setCollectorError] = useState("");

  const [collectorDropdownOpen, setCollectorDropdownOpen] =
    useState(false);

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const total = Number(totalCollection) || 0;

  const selectedCollector = collectors.find(
    (collector) => String(collector.id) === String(collectorId)
  );

  // =========================================================
  // LOAD COLLECTORS
  // =========================================================
  const loadCollectors = async () => {
    try {
      setLoadingCollectors(true);
      setCollectorError("");

      const response = await fetch(
        "/api/remittance/manual-rcd/collector",
        {
          method: "GET",
          credentials: "include",
          cache: "no-store",
        }
      );

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(
          result.message || "Failed to load collectors."
        );
      }

      if (!Array.isArray(result.data)) {
        throw new Error("Invalid collector data returned by the server.");
      }

      setCollectors(result.data);
    } catch (err) {
      console.error("LOAD MANUAL RCD COLLECTORS ERROR:", err);

      setCollectors([]);
      setCollectorError(
        err instanceof Error
          ? err.message
          : "Unable to load collectors."
      );
    } finally {
      setLoadingCollectors(false);
    }
  };

  // LOAD WHEN MODAL OPENS
  useEffect(() => {
    if (open) {
      loadCollectors();
    }
  }, [open]);

  // =========================================================
  // RESET FORM
  // =========================================================
  const resetForm = () => {
    setReportNo("");
    setReportDate(today());
    setFundSourceId("");
    setCollectorId("");
    setDateFrom(today());
    setDateTo(today());
    setTotalCollection("");
    setCollectorDropdownOpen(false);
    setError("");
  };

  // =========================================================
  // CLOSE MODAL
  // =========================================================
  const handleClose = () => {
    if (saving) return;

    resetForm();
    onClose();
  };

  // =========================================================
  // SUBMIT MANUAL RCD
  // =========================================================
  const handleSubmit = async () => {
    setError("");
    setCollectorDropdownOpen(false);

    if (!reportNo.trim()) {
      setError("Please enter the report number.");
      return;
    }

    if (!fundSourceId) {
      setError("Please select a fund source.");
      return;
    }

    if (!collectorId) {
      setError("Please select a collector.");
      return;
    }

    if (!reportDate || !dateFrom || !dateTo) {
      setError("Please complete the report and coverage dates.");
      return;
    }

    if (dateFrom > dateTo) {
      setError("Date From cannot be later than Date To.");
      return;
    }

    if (
      totalCollection.trim() === "" ||
      !Number.isFinite(total) ||
      total <= 0
    ) {
      setError("Please enter a valid total collection amount.");
      return;
    }

    const confirmed = window.confirm(
      `Create this Manual RCD?\n\n` +
        `Report Number: ${reportNo.trim()}\n` +
        `Collector: ${selectedCollector?.full_name ?? ""}\n` +
        `Total Collections: ${formatCurrency(total)}`
    );

    if (!confirmed) return;

    try {
      setSaving(true);

      const response = await fetch(
        "/api/remittance/manual-rcd",
        {
          method: "POST",
          credentials: "include",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            report_no: reportNo.trim(),
            report_date: reportDate,
            fund_source_id: fundSourceId,
            collector_id: collectorId,
            date_from: dateFrom,
            date_to: dateTo,
            total_collections: total,
          }),
        }
      );

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(
          result.message || "Failed to create Manual RCD."
        );
      }

      window.alert(
        `Manual RCD successfully created!\n\n` +
          `Report Number: ${
            result.rcd?.report_no ?? reportNo
          }\n` +
          `Total Collections: ${formatCurrency(
            Number(result.rcd?.total_collections ?? total)
          )}`
      );

      resetForm();
      onClose();
      onCreated();
    } catch (err) {
      console.error("MANUAL RCD ERROR:", err);

      setError(
        err instanceof Error
          ? err.message
          : "Unable to create Manual RCD."
      );
    } finally {
      setSaving(false);
    }
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/50 p-2 sm:p-4">
      <div className="flex max-h-[95vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">

        {/* HEADER */}
        <div className="flex items-center justify-between border-b border-slate-200 px-4 py-4 sm:px-6">
          <div>
            <h2 className="text-lg font-bold text-slate-800">
              Manual RCD Entry
            </h2>

            <p className="mt-1 text-xs text-slate-500">
              Encode collections that were not recorded in the TMS.
            </p>
          </div>

          <button
            type="button"
            onClick={handleClose}
            disabled={saving}
            className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 disabled:opacity-50"
          >
            <X size={20} />
          </button>
        </div>

        {/* BODY */}
        <div className="min-h-0 flex-1 space-y-5 overflow-y-auto p-4 sm:p-6">

          {/* RCD INFORMATION */}
          <section>
            <h3 className="mb-4 text-sm font-bold text-slate-800">
              RCD Information
            </h3>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">

              {/* REPORT NUMBER */}
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">
                  Report Number *
                </label>

                <input
                  value={reportNo}
                  onChange={(e) => setReportNo(e.target.value)}
                  disabled={saving}
                  placeholder="Enter Report Number"
                  className="h-10 w-full rounded-lg border border-slate-300 px-3 text-sm outline-none focus:border-blue-500"
                />
              </div>

              {/* REPORT DATE */}
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">
                  Report Date *
                </label>

                <input
                  type="date"
                  value={reportDate}
                  onChange={(e) => setReportDate(e.target.value)}
                  disabled={saving}
                  className="h-10 w-full rounded-lg border border-slate-300 px-3 text-sm outline-none focus:border-blue-500"
                />
              </div>

              {/* FUND SOURCE */}
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">
                  Fund Source *
                </label>

                <select
                  value={fundSourceId}
                  onChange={(e) => setFundSourceId(e.target.value)}
                  disabled={saving}
                  className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm outline-none focus:border-blue-500"
                >
                  <option value="">Select Fund Source</option>

                  {fundSources.map((fund) => (
                    <option key={fund.id} value={fund.id}>
                      {fund.fundCode} - {fund.fundName}
                    </option>
                  ))}
                </select>
              </div>

              {/* COLLECTOR */}
              <div className="relative">
                <label className="mb-1 block text-xs font-semibold text-slate-600">
                  Collector *
                </label>

                <button
                  type="button"
                  disabled={saving || loadingCollectors}
                  onClick={() =>
                    setCollectorDropdownOpen((previous) => !previous)
                  }
                  className="flex h-10 w-full items-center justify-between rounded-lg border border-slate-300 bg-white px-3 text-left text-sm outline-none transition hover:border-blue-400 focus:border-blue-500 disabled:bg-slate-100"
                >
                  <span
                    className={
                      selectedCollector
                        ? "text-slate-800"
                        : "text-slate-400"
                    }
                  >
                    {loadingCollectors
                      ? "Loading collectors..."
                      : selectedCollector?.full_name ||
                        "Select Collector"}
                  </span>

                  {loadingCollectors ? (
                    <Loader2
                      size={16}
                      className="animate-spin text-slate-400"
                    />
                  ) : (
                    <ChevronDown
                      size={16}
                      className={`text-slate-500 transition-transform ${
                        collectorDropdownOpen ? "rotate-180" : ""
                      }`}
                    />
                  )}
                </button>

                {/* DROPDOWN OPTIONS - ALWAYS DOWNWARD */}
                {collectorDropdownOpen && (
                  <div className="absolute left-0 top-full z-[120] mt-1 max-h-56 w-full overflow-y-auto rounded-lg border border-slate-200 bg-white shadow-xl">
                    {collectors.length === 0 ? (
                      <div className="px-3 py-3 text-sm text-slate-400">
                        No collectors available.
                      </div>
                    ) : (
                      collectors.map((collector) => (
                        <button
                          key={collector.id}
                          type="button"
                          onClick={() => {
                            setCollectorId(collector.id);
                            setCollectorDropdownOpen(false);
                          }}
                          className={`flex w-full items-center justify-between px-3 py-2.5 text-left text-sm transition hover:bg-blue-50 ${
                            collectorId === collector.id
                              ? "bg-blue-50 font-semibold text-blue-700"
                              : "text-slate-700"
                          }`}
                        >
                          <span>{collector.full_name}</span>

                          {collectorId === collector.id && (
                            <Check
                              size={16}
                              className="text-blue-600"
                            />
                          )}
                        </button>
                      ))
                    )}
                  </div>
                )}
              </div>

              {/* DATE FROM */}
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">
                  Date From *
                </label>

                <input
                  type="date"
                  value={dateFrom}
                  onChange={(e) => setDateFrom(e.target.value)}
                  disabled={saving}
                  className="h-10 w-full rounded-lg border border-slate-300 px-3 text-sm outline-none focus:border-blue-500"
                />
              </div>

              {/* DATE TO */}
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">
                  Date To *
                </label>

                <input
                  type="date"
                  value={dateTo}
                  onChange={(e) => setDateTo(e.target.value)}
                  disabled={saving}
                  className="h-10 w-full rounded-lg border border-slate-300 px-3 text-sm outline-none focus:border-blue-500"
                />
              </div>

            </div>

            {/* COLLECTOR LOAD ERROR */}
            {collectorError && (
              <div className="mt-3 flex items-center justify-between gap-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                <span>{collectorError}</span>

                <button
                  type="button"
                  onClick={loadCollectors}
                  disabled={loadingCollectors}
                  className="inline-flex shrink-0 items-center gap-1 font-semibold hover:underline disabled:opacity-50"
                >
                  <RefreshCw size={13} />
                  Retry
                </button>
              </div>
            )}
          </section>

          {/* TOTAL COLLECTION */}
          <section>
            <div className="rounded-xl border border-blue-200 bg-blue-50/60 p-5">
              <label className="mb-2 block text-sm font-bold text-slate-700">
                Total Collection (₱) *
              </label>

              <input
                type="number"
                min="0.01"
                step="0.01"
                value={totalCollection}
                onChange={(e) =>
                  setTotalCollection(e.target.value)
                }
                disabled={saving}
                placeholder="Enter total collection amount"
                className="h-14 w-full rounded-lg border border-blue-200 bg-white px-4 text-right text-2xl font-bold tabular-nums text-blue-700 outline-none focus:border-blue-500"
              />

              <p className="mt-2 text-xs text-slate-500">
                Enter the total collection amount for this RCD report.
              </p>
            </div>
          </section>

          {/* SUBMISSION ERROR */}
          {error && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              {error}
            </div>
          )}
        </div>

        {/* FOOTER */}
        <div className="flex flex-col-reverse gap-2 border-t border-slate-200 bg-white px-4 py-4 sm:flex-row sm:justify-end sm:px-6">

          <button
            type="button"
            onClick={handleClose}
            disabled={saving}
            className="h-10 rounded-lg border border-slate-300 px-5 text-sm font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-50"
          >
            Cancel
          </button>

          <button
            type="button"
            onClick={handleSubmit}
            disabled={
              saving ||
              total <= 0 ||
              loadingCollectors ||
              collectors.length === 0
            }
            className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-blue-600 px-5 text-sm font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {saving ? (
              <>
                <Loader2 size={16} className="animate-spin" />
                Saving...
              </>
            ) : (
              <>
                <Save size={16} />
                Save Manual RCD
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
