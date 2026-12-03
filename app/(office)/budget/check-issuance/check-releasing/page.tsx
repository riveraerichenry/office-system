"use client";

import { useState } from "react";
import CheckReleasing from "../../components/check-issuance/check-releasing/CheckReleasing";

export default function CheckReleasingPage() {
  const [refreshKey] = useState(0);

  const formatCurrency = (
    value: number | string | null | undefined
  ) => {
    return new Intl.NumberFormat("en-PH", {
      style: "currency",
      currency: "PHP",
    }).format(Number(value || 0));
  };

  const formatDate = (value: string | null | undefined) => {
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
      <CheckReleasing
        formatCurrency={formatCurrency}
        formatDate={formatDate}
        refreshKey={refreshKey}
      />
    </div>
  );
}