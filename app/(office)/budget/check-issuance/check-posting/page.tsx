"use client";

import CheckPosting from "../../components/check-issuance/check-posting/CheckPosting";

export default function CheckPostingPage() {
  const formatCurrency = (
    value: number | string | null | undefined
  ): string => {
    return new Intl.NumberFormat("en-PH", {
      style: "currency",
      currency: "PHP",
    }).format(Number(value || 0));
  };

  const formatDate = (
    value: string | null | undefined
  ): string => {
    if (!value) return "-";

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) return "-";

    return date.toLocaleDateString("en-PH", {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  };

  return (
    <div className="p-4 md:p-6">
      <CheckPosting
        formatCurrency={formatCurrency}
        formatDate={formatDate}
      />
    </div>
  );
}