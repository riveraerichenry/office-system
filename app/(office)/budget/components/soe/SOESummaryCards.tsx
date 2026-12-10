
"use client";

import {
  Banknote,
  FileMinus,
  Landmark,
  Wallet,
} from "lucide-react";
import { formatCurrency } from "./SOEUtils";

export type SummaryData = {
  releasedChecks: number;
  operatingEntries: number;
  operatingDisbursements: number;
  withheldDeductions: number;
  trustLiabilityPayments: number;
  netDisbursement: number;
  totalEntries: number;
};

type Props = {
  data: SummaryData | null;
  loading: boolean;
};

export default function SOESummaryCards({ data, loading }: Props) {
  const cards = [
    {
      title: "Operating Disbursements",
      value: data?.operatingDisbursements || 0,
      description: `${data?.operatingEntries || 0} operating entries`,
      icon: Wallet,
      iconClass: "bg-blue-50 text-blue-700",
    },
    {
      title: "Withheld Deductions",
      value: data?.withheldDeductions || 0,
      description: "Amounts held in trust",
      icon: FileMinus,
      iconClass: "bg-orange-50 text-orange-700",
    },
    {
      title: "Trust Liability Payments",
      value: data?.trustLiabilityPayments || 0,
      description: "Subsequent remittances",
      icon: Landmark,
      iconClass: "bg-purple-50 text-purple-700",
    },
    {
      title: "Net Disbursement",
      value: data?.netDisbursement || 0,
      description: `${data?.releasedChecks || 0} released checks`,
      icon: Banknote,
      iconClass: "bg-green-50 text-green-700",
    },
  ];

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {cards.map((card) => {
        const Icon = card.icon;

        return (
          <div
            key={card.title}
            className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-sm font-medium text-gray-500">
                  {card.title}
                </p>

                <p className="mt-3 break-words text-xl font-bold tracking-tight text-gray-900">
                  {loading ? "Loading..." : formatCurrency(card.value)}
                </p>
              </div>

              <div className={`shrink-0 rounded-lg p-3 ${card.iconClass}`}>
                <Icon size={21} />
              </div>
            </div>

            <p className="mt-3 text-xs text-gray-500">
              {card.description}
            </p>
          </div>
        );
      })}
    </div>
  );
}
