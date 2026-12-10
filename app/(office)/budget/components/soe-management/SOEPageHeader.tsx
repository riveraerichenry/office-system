
"use client";

import { ReactNode } from "react";

type Props = {
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
  actionIcon?: ReactNode;
};

export default function SOEPageHeader({
  title,
  description,
  actionLabel,
  onAction,
  actionIcon,
}: Props) {
  return (
    <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0">
        <h1 className="text-xl font-bold tracking-tight text-slate-800 sm:text-2xl">
          {title}
        </h1>
        <p className="mt-1 text-sm text-slate-500">{description}</p>
      </div>

      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#6689A5] px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#557791] sm:w-auto"
        >
          {actionIcon}
          {actionLabel}
        </button>
      )}
    </div>
  );
}
