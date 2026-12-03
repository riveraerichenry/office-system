
"use client";

import { useMemo, useState } from "react";
import { X, Calculator, PencilLine, Receipt } from "lucide-react";
import { generateUUID } from "@/lib/generateUUID";

import type {
  DVItem,
  DVDeduction,
  DVDeductionComputationMethod,
} from "./types";

type Props = {
  items: DVItem[];
  basicAmount: number;
  onClose: () => void;
  onSave: (deduction: DVDeduction) => void;
  initialData?: DVDeduction | null;
};

const DEDUCTION_OPTIONS = [
  "EWT",
  "Retention",
  "VAT",
  "LD",
  "Others",
] as const;

const peso = (value: number) =>
  new Intl.NumberFormat("en-PH", {
    style: "currency",
    currency: "PHP",
    minimumFractionDigits: 2,
  }).format(value);

const inputClass =
  "w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 outline-none focus:border-[#6689A5] focus:ring-2 focus:ring-[#6689A5]/20";

const labelClass =
  "mb-1.5 block text-xs font-semibold text-slate-600";

export default function DVDeductionModal({
  items,
  basicAmount,
  onClose,
  onSave,
  initialData,
}: Props) {
  void items;

  const initialName = initialData?.deduction_name ?? "";

  const isCustomName =
    initialName !== "" &&
    !DEDUCTION_OPTIONS.slice(0, -1).includes(
      initialName as (typeof DEDUCTION_OPTIONS)[number]
    );

  const [deductionName, setDeductionName] = useState(
    isCustomName ? "Others" : initialName
  );

  const [otherDeductionName, setOtherDeductionName] =
    useState(isCustomName ? initialName : "");

  const [deductionType, setDeductionType] =
    useState<DVDeductionComputationMethod>(
      initialData?.deduction_type === "PERCENTAGE"
        ? "PERCENTAGE"
        : "FIXED"
    );

  const [basisAmount] = useState<number>(
    Number(basicAmount) || 0
  );

  const [rate, setRate] = useState<number>(
    Number(initialData?.rate) || 0
  );

  const [deductionAmount, setDeductionAmount] = useState<number>(
    Number(initialData?.deduction_amount) || 0
  );

  const [remarks, setRemarks] = useState(
    initialData?.remarks ?? ""
  );

  const [error, setError] = useState("");

  const finalDeductionName =
    deductionName === "Others"
      ? otherDeductionName.trim()
      : deductionName;

  const computedAmount = useMemo(() => {
    if (deductionType === "FIXED") {
      return Number(deductionAmount) || 0;
    }

    return Number(
      ((basisAmount * rate) / 100).toFixed(2)
    );
  }, [deductionType, basisAmount, rate, deductionAmount]);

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

  function handleSubmit() {
    setError("");

    if (!deductionName) {
      setError("Please select a deduction.");
      return;
    }

    if (
      deductionName === "Others" &&
      !otherDeductionName.trim()
    ) {
      setError("Please specify the deduction name.");
      return;
    }

    if (deductionType === "PERCENTAGE") {
      if (basisAmount <= 0) {
        setError("Gross DV amount must be greater than zero.");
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
        setError("Deduction amount must be greater than zero.");
        return;
      }
    }

    if (!Number.isFinite(computedAmount) || computedAmount <= 0) {
      setError("Deduction amount must be greater than zero.");
      return;
    }

    const deduction: DVDeduction = {
      id: initialData?.id ?? generateUUID(),
      deduction_name: finalDeductionName,
      deduction_type: deductionType,
      basis_amount:
        deductionType === "PERCENTAGE"
          ? basisAmount
          : 0,
      rate:
        deductionType === "PERCENTAGE"
          ? rate
          : 0,
      deduction_amount: Number(computedAmount.toFixed(2)),
      remarks: remarks.trim(),
    };

    onSave(deduction);
  }

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/50 p-2 backdrop-blur-[2px]">
      <div className="flex max-h-[95vh] w-full max-w-3xl flex-col overflow-hidden rounded-lg border border-slate-200 bg-[#F8FAFC] shadow-2xl">

        {/* HEADER */}

        <header className="flex shrink-0 items-center justify-between border-b border-[#C7D8E3] bg-[#D6E5EF] px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#83A8C5] text-white">
              <Receipt size={20} />
            </div>

            <div>
              <h2 className="text-base font-semibold text-slate-800">
                {initialData
                  ? "Edit Deduction"
                  : "Add Deduction"}
              </h2>

              <p className="text-xs text-slate-500">
                Enter deduction details and amount.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-2 text-slate-500 hover:bg-white/60"
          >
            <X size={18} />
          </button>
        </header>

        {/* CONTENT */}

        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-4 sm:p-5">

          {error && (
            <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
              {error}
            </div>
          )}

          {/* BASIC DETAILS */}

          <section className="rounded-md border border-slate-200 bg-white p-4">
            <h3 className="mb-4 border-b border-slate-200 pb-2 text-sm font-semibold text-[#557992]">
              Deduction Information
            </h3>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">

              {/* NAME */}

              <div className="sm:col-span-2">
                <label className={labelClass}>
                  Deduction
                </label>

                <select
                  value={deductionName}
                  onChange={(e) => {
                    setDeductionName(e.target.value);
                    setError("");
                  }}
                  className={inputClass}
                >
                  <option value="">Select deduction</option>

                  {DEDUCTION_OPTIONS.map((option) => (
                    <option key={option} value={option}>
                      {option}
                    </option>
                  ))}
                </select>
              </div>

              {/* OTHER NAME */}

              {deductionName === "Others" && (
                <div className="sm:col-span-2">
                  <label className={labelClass}>
                    Specify Deduction
                  </label>

                  <input
                    value={otherDeductionName}
                    onChange={(e) =>
                      setOtherDeductionName(e.target.value)
                    }
                    placeholder="Enter deduction name"
                    className={inputClass}
                  />
                </div>
              )}

              {/* TYPE */}

              <div className="sm:col-span-2">
                <label className={labelClass}>
                  Computation Type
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
                  onChange={(e) => setRemarks(e.target.value)}
                  rows={2}
                  placeholder="Optional remarks"
                  className={inputClass}
                />
              </div>
            </div>
          </section>

          {/* COMPUTATION */}

          <section className="rounded-md border border-slate-200 bg-white p-4">
            <div className="mb-4 flex items-center gap-2 border-b border-slate-200 pb-2">
              {deductionType === "PERCENTAGE" ? (
                <Calculator size={16} className="text-[#6689A5]" />
              ) : (
                <PencilLine size={16} className="text-[#6689A5]" />
              )}

              <h3 className="text-sm font-semibold text-[#557992]">
                {deductionType === "PERCENTAGE"
                  ? "Percentage Computation"
                  : "Fixed Deduction Amount"}
              </h3>
            </div>

            {/* PERCENTAGE */}

            {deductionType === "PERCENTAGE" && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">

                  {/* BASIS */}

                  <div>
                    <label className={labelClass}>
                      Gross DV Amount
                    </label>

                    <input
                      type="number"
                      value={basisAmount}
                      readOnly
                      className={`${inputClass} bg-slate-100 font-semibold`}
                    />

                    <p className="mt-1 text-[10px] text-slate-400">
                      Based on the original gross DV amount.
                    </p>
                  </div>

                  {/* RATE */}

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

                  {/* RESULT */}

                  <div>
                    <label className={labelClass}>
                      Computed Amount
                    </label>

                    <input
                      value={peso(computedAmount)}
                      readOnly
                      className={`${inputClass} bg-slate-100 font-semibold`}
                    />
                  </div>
                </div>

                <div className="rounded-md border border-[#D5E3EC] bg-[#EDF3F7] p-3">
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

          <section className="rounded-md border border-[#D5E3EC] bg-[#EDF3F7] p-4">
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
            <p className="text-[10px] text-slate-400">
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
              className="rounded-md border border-slate-300 bg-white px-4 py-2.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
            >
              Cancel
            </button>

            <button
              type="button"
              onClick={handleSubmit}
              className="rounded-md bg-[#6689A5] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#557992]"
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
