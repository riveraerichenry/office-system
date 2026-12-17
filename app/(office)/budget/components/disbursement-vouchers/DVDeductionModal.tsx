
"use client";

import { useEffect, useMemo, useState } from "react";
import {
  X,
  Calculator,
  PencilLine,
  Receipt,
  Loader2,
  RefreshCw,
} from "lucide-react";

import { generateUUID } from "@/lib/generateUUID";

import type {
  DVItem,
  DVDeduction,
  DVDeductionComputationMethod,
  SOEDeductionMapping,
} from "./types";

type Props = {
  items: DVItem[];
  basicAmount: number;
  onClose: () => void;
  onSave: (deduction: DVDeduction) => void;
  initialData?: DVDeduction | null;
};

const peso = (value: number) =>
  new Intl.NumberFormat("en-PH", {
    style: "currency",
    currency: "PHP",
    minimumFractionDigits: 2,
  }).format(value);

// OFFICE MODAL INPUT DESIGN

const inputClass =
  "w-full rounded-md border-b border-slate-300 bg-transparent px-2.5 py-2 text-sm text-slate-700 outline-none transition focus:border-[#6689A5] focus:ring-0 disabled:opacity-60";

const labelClass =
  "mb-1 block text-[11px] font-semibold text-slate-600";

export default function DVDeductionModal({
  items,
  basicAmount,
  onClose,
  onSave,
  initialData,
}: Props) {
  void items;

  // ============================================================
  // SOE MAPPINGS
  // ============================================================

  const [mappings, setMappings] = useState<
    SOEDeductionMapping[]
  >([]);

  const [loadingMappings, setLoadingMappings] =
    useState(true);

  const [mappingError, setMappingError] = useState("");

  const [selectedMappingId, setSelectedMappingId] =
    useState(initialData?.deduction_mapping_id ?? "");

  // ============================================================
  // FORM STATES
  // ============================================================

  const [deductionType, setDeductionType] =
    useState<DVDeductionComputationMethod>(
      initialData?.deduction_type === "PERCENTAGE"
        ? "PERCENTAGE"
        : "FIXED"
    );

  const [basisAmount] = useState(
    Number(basicAmount) || 0
  );

  const [rate, setRate] = useState(
    Number(initialData?.rate) || 0
  );

  const [deductionAmount, setDeductionAmount] =
    useState(
      Number(initialData?.deduction_amount) || 0
    );

  const [remarks, setRemarks] = useState(
    initialData?.remarks ?? ""
  );

  const [error, setError] = useState("");

  // ============================================================
  // FETCH MAPPINGS
  // ============================================================

  async function fetchMappings() {
    setLoadingMappings(true);
    setMappingError("");

    try {
      const response = await fetch(
        "/budget/api/soe/management/deduction-mappings",
        {
          method: "GET",
          credentials: "include",
          cache: "no-store",
        }
      );

      const json = await response.json();

      if (!response.ok || json.success === false) {
        throw new Error(
          json.message ||
            "Unable to load SOE deduction mappings."
        );
      }

      const records: SOEDeductionMapping[] =
        Array.isArray(json.data) ? json.data : [];

      const validRecords = records.filter(
        (record) =>
          record.id &&
          record.deduction_type &&
          record.reporting_line_id &&
          record.line_code
      );

      setMappings(validRecords);
    } catch (err) {
      setMappingError(
        err instanceof Error
          ? err.message
          : "Unable to load deduction mappings."
      );
    } finally {
      setLoadingMappings(false);
    }
  }

  useEffect(() => {
    fetchMappings();
  }, []);

  // ============================================================
  // SELECTED MAPPING
  // ============================================================

  const selectedMapping = useMemo(
    () =>
      mappings.find(
        (mapping) => mapping.id === selectedMappingId
      ) ?? null,
    [mappings, selectedMappingId]
  );

  // ============================================================
  // COMPUTED AMOUNT
  // ============================================================

  const computedAmount = useMemo(() => {
    if (deductionType === "FIXED") {
      return Number(deductionAmount) || 0;
    }

    return Number(
      ((basisAmount * rate) / 100).toFixed(2)
    );
  }, [
    deductionType,
    basisAmount,
    rate,
    deductionAmount,
  ]);

  // ============================================================
  // CHANGE COMPUTATION TYPE
  // ============================================================

  function handleTypeChange(
    newType: DVDeductionComputationMethod
  ) {
    setDeductionType(newType);
    setError("");

    if (newType === "FIXED") {
      setRate(0);
    } else {
      setDeductionAmount(0);
    }
  }

  // ============================================================
  // SUBMIT
  // ============================================================

  function handleSubmit() {
    setError("");

    if (loadingMappings) {
      setError(
        "Please wait while deduction mappings are loading."
      );
      return;
    }

    if (!selectedMapping) {
      setError("Please select an SOE deduction mapping.");
      return;
    }

    if (
      !selectedMapping.reporting_line_id ||
      !selectedMapping.line_code
    ) {
      setError(
        "The selected deduction has no valid SOE reporting line."
      );
      return;
    }

    if (deductionType === "PERCENTAGE") {
      if (basisAmount <= 0) {
        setError(
          "Gross DV amount must be greater than zero."
        );
        return;
      }

      if (!Number.isFinite(rate) || rate <= 0) {
        setError("Rate must be greater than zero.");
        return;
      }
    } else {
      if (
        !Number.isFinite(deductionAmount) ||
        deductionAmount <= 0
      ) {
        setError(
          "Deduction amount must be greater than zero."
        );
        return;
      }
    }

    if (
      !Number.isFinite(computedAmount) ||
      computedAmount <= 0
    ) {
      setError(
        "Deduction amount must be greater than zero."
      );
      return;
    }

    const deduction: DVDeduction = {
      id: initialData?.id ?? generateUUID(),

      deduction_name: selectedMapping.deduction_type,
      deduction_type: deductionType,

      deduction_mapping_id: selectedMapping.id,

      soe_reporting_line_id:
        selectedMapping.reporting_line_id,

      soe_reporting_line_code:
        selectedMapping.line_code,

      basis_amount:
        deductionType === "PERCENTAGE"
          ? basisAmount
          : 0,

      rate:
        deductionType === "PERCENTAGE"
          ? rate
          : 0,

      deduction_amount: Number(
        computedAmount.toFixed(2)
      ),

      remarks: remarks.trim(),
    };

    onSave(deduction);
  }

  // ============================================================
  // RENDER
  // ============================================================

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-900/50 p-2 backdrop-blur-[2px]">

      <div className="flex max-h-[95vh] w-full max-w-3xl flex-col overflow-hidden rounded-md border border-slate-200 bg-[#F8FAFC] shadow-2xl">

        {/* HEADER */}

        <header className="flex shrink-0 items-center justify-between border-b border-[#C7D8E3] bg-[#D6E5EF] px-4 py-3 sm:px-6">

          <div className="flex items-center gap-3">

            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#83A8C5] text-white">
              <Receipt size={20} />
            </div>

            <div>
              <h2 className="text-base font-semibold text-[#557992]">
                {initialData
                  ? "Edit Deduction"
                  : "Add Deduction"}
              </h2>

              <p className="text-xs text-slate-500">
                Select an SOE deduction mapping and enter its amount.
              </p>
            </div>

          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-2 text-slate-500 transition hover:bg-white/60"
          >
            <X size={18} />
          </button>

        </header>

        {/* CONTENT */}

        <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-3 sm:p-4">

          {/* ERROR */}

          {error && (
            <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
              {error}
            </div>
          )}

          {/* MAPPING ERROR */}

          {mappingError && (
            <div className="flex items-center justify-between gap-3 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
              <span>{mappingError}</span>

              <button
                type="button"
                onClick={fetchMappings}
                disabled={loadingMappings}
                className="flex shrink-0 items-center gap-1 font-semibold hover:underline disabled:opacity-50"
              >
                <RefreshCw size={12} />
                Retry
              </button>
            </div>
          )}

          {/* DEDUCTION INFORMATION */}

          <section className="rounded-md border border-slate-200 bg-white p-3 sm:p-4">

            <h3 className="mb-3 border-b border-slate-200 pb-2 text-sm font-semibold text-[#557992]">
              Deduction Information
            </h3>

            <div className="grid grid-cols-1 gap-x-5 gap-y-3 sm:grid-cols-2">

              {/* DEDUCTION MAPPING */}

              <div className="sm:col-span-2">

                <label className={labelClass}>
                  SOE Deduction Mapping *
                </label>

                <div className="flex gap-2">

                  <select
                    value={selectedMappingId}
                    onChange={(e) => {
                      setSelectedMappingId(e.target.value);
                      setError("");
                    }}
                    disabled={loadingMappings}
                    className={inputClass}
                  >
                    <option value="">
                      {loadingMappings
                        ? "Loading deduction mappings..."
                        : "Select deduction"}
                    </option>

                    {mappings.map((mapping) => (
                      <option
                        key={mapping.id}
                        value={mapping.id}
                      >
                        {mapping.deduction_type}
                      </option>
                    ))}
                  </select>

                  <button
                    type="button"
                    onClick={fetchMappings}
                    disabled={loadingMappings}
                    title="Refresh mappings"
                    className="flex shrink-0 items-center justify-center rounded-md border border-slate-300 px-3 text-slate-600 transition hover:bg-slate-50 disabled:opacity-50"
                  >
                    {loadingMappings ? (
                      <Loader2
                        size={16}
                        className="animate-spin"
                      />
                    ) : (
                      <RefreshCw size={16} />
                    )}
                  </button>

                </div>

                <p className="mt-1 text-[10px] text-slate-400">
                  Options are loaded from soe_deduction_mappings.
                </p>

              </div>

              {/* REPORTING LINE CODE */}

              <div>
                <label className={labelClass}>
                  SOE Reporting Line Code
                </label>

                <input
                  value={selectedMapping?.line_code ?? ""}
                  readOnly
                  placeholder="Automatically assigned"
                  className={`${inputClass} bg-slate-50 font-semibold text-[#557992]`}
                />
              </div>

              {/* REPORTING LINE ID */}

              <div>
                <label className={labelClass}>
                  SOE Reporting Line ID
                </label>

                <input
                  value={
                    selectedMapping?.reporting_line_id ?? ""
                  }
                  readOnly
                  placeholder="Automatically assigned"
                  className={`${inputClass} bg-slate-50 text-slate-500`}
                />
              </div>

              {/* COMPUTATION TYPE */}

              <div className="sm:col-span-2">

                <label className={labelClass}>
                  Computation Type *
                </label>

                <select
                  value={deductionType}
                  onChange={(e) =>
                    handleTypeChange(
                      e.target.value as DVDeductionComputationMethod
                    )
                  }
                  className={inputClass}
                >
                  <option value="PERCENTAGE">
                    Percentage
                  </option>

                  <option value="FIXED">
                    Fixed Amount
                  </option>
                </select>

              </div>

              {/* REMARKS */}

              <div className="sm:col-span-2">

                <label className={labelClass}>
                  Remarks
                </label>

                <textarea
                  value={remarks}
                  onChange={(e) =>
                    setRemarks(e.target.value)
                  }
                  rows={2}
                  placeholder="Optional remarks"
                  className="w-full resize-none rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 outline-none transition focus:border-[#6689A5] focus:ring-2 focus:ring-[#6689A5]/20"
                />

              </div>

            </div>
          </section>

          {/* COMPUTATION */}

          <section className="rounded-md border border-slate-200 bg-white p-3 sm:p-4">

            <div className="mb-3 flex items-center gap-2 border-b border-slate-200 pb-2">

              {deductionType === "PERCENTAGE" ? (
                <Calculator
                  size={16}
                  className="text-[#6689A5]"
                />
              ) : (
                <PencilLine
                  size={16}
                  className="text-[#6689A5]"
                />
              )}

              <h3 className="text-sm font-semibold text-[#557992]">
                {deductionType === "PERCENTAGE"
                  ? "Percentage Computation"
                  : "Fixed Deduction Amount"}
              </h3>

            </div>

            {/* PERCENTAGE */}

            {deductionType === "PERCENTAGE" && (
              <div className="space-y-3">

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">

                  <div>
                    <label className={labelClass}>
                      Gross DV Amount
                    </label>

                    <input
                      type="number"
                      value={basisAmount}
                      readOnly
                      className={`${inputClass} bg-slate-50 font-semibold`}
                    />

                    <p className="mt-1 text-[10px] text-slate-400">
                      Based on the original gross DV amount.
                    </p>
                  </div>

                  <div>
                    <label className={labelClass}>
                      Rate (%)
                    </label>

                    <input
                      type="number"
                      min="0"
                      step="0.0001"
                      value={rate || ""}
                      onChange={(e) =>
                        setRate(Number(e.target.value) || 0)
                      }
                      placeholder="0"
                      className={inputClass}
                    />
                  </div>

                  <div>
                    <label className={labelClass}>
                      Computed Amount
                    </label>

                    <input
                      value={peso(computedAmount)}
                      readOnly
                      className={`${inputClass} bg-slate-50 font-semibold text-[#557992]`}
                    />
                  </div>

                </div>

                <div className="rounded-md border border-[#D5E3EC] bg-[#EDF3F7] px-3 py-2.5">

                  <p className="text-xs text-slate-600">
                    <span className="font-semibold">
                      Computation:
                    </span>{" "}
                    {peso(basisAmount)} × {rate}% ={" "}
                    <span className="font-semibold text-[#557992]">
                      {peso(computedAmount)}
                    </span>
                  </p>

                </div>

              </div>
            )}

            {/* FIXED */}

            {deductionType === "FIXED" && (
              <div>

                <label className={labelClass}>
                  Fixed Deduction Amount
                </label>

                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={deductionAmount || ""}
                  onChange={(e) =>
                    setDeductionAmount(
                      Number(e.target.value) || 0
                    )
                  }
                  placeholder="0.00"
                  className={inputClass}
                />

                <p className="mt-1 text-[10px] text-slate-400">
                  Enter the actual deduction amount.
                </p>

              </div>
            )}

          </section>

          {/* TOTAL */}

          <section className="rounded-md border border-[#D5E3EC] bg-[#EDF3F7] p-3 sm:p-4">

            <div className="flex items-center justify-between">

              <div>
                <p className="text-[10px] font-semibold uppercase text-[#557992]">
                  Total Deduction
                </p>

                <p className="mt-1 text-xl font-bold text-[#557992]">
                  {peso(computedAmount)}
                </p>
              </div>

              <div className="text-right text-xs text-slate-500">
                {deductionType === "PERCENTAGE"
                  ? `${rate}%`
                  : "Fixed"}
              </div>

            </div>

          </section>

        </div>

        {/* FOOTER */}

        <footer className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-white px-4 py-3 sm:px-6">

          <div>
            <p className="text-[10px] font-semibold text-slate-400">
              DEDUCTION AMOUNT
            </p>

            <p className="text-lg font-bold text-[#557992]">
              {peso(computedAmount)}
            </p>
          </div>

          <div className="flex gap-2">

            <button
              type="button"
              onClick={onClose}
              className="rounded-md border border-slate-300 bg-white px-4 py-2.5 text-xs font-semibold text-slate-600 transition hover:bg-slate-50"
            >
              Cancel
            </button>

            <button
              type="button"
              onClick={handleSubmit}
              disabled={
                loadingMappings ||
                mappings.length === 0
              }
              className="rounded-md bg-[#6689A5] px-5 py-2.5 text-xs font-semibold text-white transition hover:bg-[#557992] disabled:cursor-not-allowed disabled:bg-slate-300"
            >
              {initialData
                ? "Update Deduction"
                : "Add Deduction"}
            </button>

          </div>

        </footer>

      </div>
    </div>
  );
}
