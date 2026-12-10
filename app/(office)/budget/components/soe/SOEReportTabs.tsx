
"use client";

import { FileText, ListTree, Landmark } from "lucide-react";

export type SOETab = "regular" | "disaggregated" | "trust";

type Props = {
  activeTab: SOETab;
  onChange: (tab: SOETab) => void;
};

const tabs = [
  {
    id: "regular" as SOETab,
    label: "Regular SOE",
    description: "Sector and function",
    icon: FileText,
  },
  {
    id: "disaggregated" as SOETab,
    label: "Disaggregated SOE",
    description: "Office and account",
    icon: ListTree,
  },
  {
    id: "trust" as SOETab,
    label: "Trust Liabilities",
    description: "Withheld and paid",
    icon: Landmark,
  },
];

export default function SOEReportTabs({
  activeTab,
  onChange,
}: Props) {
  return (
    <div className="grid grid-cols-1 gap-2 rounded-xl border border-gray-200 bg-white p-2 sm:grid-cols-3">
      {tabs.map((tab) => {
        const Icon = tab.icon;
        const active = activeTab === tab.id;

        return (
          <button
            key={tab.id}
            type="button"
            onClick={() => onChange(tab.id)}
            className={`flex items-center gap-3 rounded-lg px-4 py-3 text-left transition ${
              active
                ? "bg-blue-50 text-blue-800 ring-1 ring-blue-200"
                : "text-gray-600 hover:bg-gray-50"
            }`}
          >
            <Icon size={21} className="shrink-0" />

            <span className="min-w-0">
              <span className="block text-sm font-semibold">
                {tab.label}
              </span>
              <span className="mt-0.5 block text-xs opacity-70">
                {tab.description}
              </span>
            </span>
          </button>
        );
      })}
    </div>
  );
}
