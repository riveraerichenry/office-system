
"use client";

import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import {
  Plus,
  Search,
  Pencil,
  X,
  RefreshCw,
  AlertCircle,
  CheckCircle2,
  Power,
  Link2,
  ArrowRight,
} from "lucide-react";

import SOEPageHeader from "../../../components/soe-management/SOEPageHeader";
import SOEDataTable, {
  SOEColumn,
} from "../../../components/soe-management/SOEDataTable";

type ExpenseAccount = {
  id: string;
  category_id: string;
  account_code: string;
  account_name: string;
  description?: string | null;
  is_active: boolean;
  category_code?: string;
  category_name?: string;
};

type ReportingLine = {
  id: string;
  line_code: string | null;
  line_name: string;
  line_type: string;
  function_id: string;
  function_code?: string;
  function_name?: string;
  sector_id?: string;
  sector_code?: string;
  sector_name?: string;
  is_active: boolean;
};

type AccountMapping = {
  id: string;
  expense_account_id: string;
  reporting_line_id: string;
  account_code?: string;
  account_name?: string;
  category_code?: string;
  category_name?: string;
  line_code?: string | null;
  line_name?: string;
  line_type?: string;
  function_name?: string;
  function_code?: string;
  sector_name?: string;
  is_active: boolean;
  created_at?: string;
  updated_at?: string;
};

type MappingForm = {
  expense_account_id: string;
  reporting_line_id: string;
  is_active: boolean;
};

const initialForm: MappingForm = {
  expense_account_id: "",
  reporting_line_id: "",
  is_active: true,
};

function formatLineType(value?: string) {
  if (!value) return "—";

  return value
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

export default function SOEAccountMappingsPage() {
  const [mappings, setMappings] = useState<AccountMapping[]>([]);
  const [accounts, setAccounts] = useState<ExpenseAccount[]>([]);
  const [reportingLines, setReportingLines] = useState<ReportingLine[]>([]);

  const [loading, setLoading] = useState(true);
  const [loadingAccounts, setLoadingAccounts] = useState(true);
  const [loadingLines, setLoadingLines] = useState(true);
  const [saving, setSaving] = useState(false);

  const [search, setSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("");
  const [selectedSector, setSelectedSector] = useState("");
  const [includeInactive, setIncludeInactive] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingMapping, setEditingMapping] =
    useState<AccountMapping | null>(null);
  const [form, setForm] = useState<MappingForm>(initialForm);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const fetchAccounts = useCallback(async () => {
    setLoadingAccounts(true);

    try {
      const response = await fetch(
        "/budget/api/soe/management/account-mappings?view=accounts",
        { cache: "no-store" }
      );

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message || "Unable to load expense accounts.");
      }

      setAccounts(Array.isArray(result.data) ? result.data : []);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to load expense accounts."
      );
    } finally {
      setLoadingAccounts(false);
    }
  }, []);

  const fetchReportingLines = useCallback(async () => {
    setLoadingLines(true);

    try {
      const response = await fetch(
        "/budget/api/soe/management/reporting-lines",
        { cache: "no-store" }
      );

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(
          result.message || "Unable to load reporting lines."
        );
      }

      setReportingLines(Array.isArray(result.data) ? result.data : []);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to load reporting lines."
      );
    } finally {
      setLoadingLines(false);
    }
  }, []);

  const fetchMappings = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const params = new URLSearchParams();

      if (includeInactive) {
        params.set("include_inactive", "true");
      }

      const response = await fetch(
        `/budget/api/soe/management/account-mappings?${params.toString()}`,
        { cache: "no-store" }
      );

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message || "Unable to load account mappings.");
      }

      setMappings(Array.isArray(result.data) ? result.data : []);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to load account mappings."
      );
    } finally {
      setLoading(false);
    }
  }, [includeInactive]);

  useEffect(() => {
    fetchAccounts();
    fetchReportingLines();
  }, [fetchAccounts, fetchReportingLines]);

  useEffect(() => {
    fetchMappings();
  }, [fetchMappings]);

  const categories = useMemo(() => {
    const unique = new Map<
      string,
      { id: string; code?: string; name: string }
    >();

    accounts.forEach((account) => {
      if (account.category_id && account.category_name) {
        unique.set(account.category_id, {
          id: account.category_id,
          code: account.category_code,
          name: account.category_name,
        });
      }
    });

    return Array.from(unique.values());
  }, [accounts]);

  const sectors = useMemo(() => {
    const unique = new Map<
      string,
      { id: string; code?: string; name: string }
    >();

    reportingLines.forEach((line) => {
      if (line.sector_id && line.sector_name) {
        unique.set(line.sector_id, {
          id: line.sector_id,
          code: line.sector_code,
          name: line.sector_name,
        });
      }
    });

    return Array.from(unique.values());
  }, [reportingLines]);

  const availableAccounts = useMemo(() => {
    return accounts.filter((account) => {
      if (!account.is_active) return false;

      if (
        selectedCategory &&
        account.category_id !== selectedCategory
      ) {
        return false;
      }

      return true;
    });
  }, [accounts, selectedCategory]);

  const availableLines = useMemo(() => {
    return reportingLines.filter((line) => {
      if (!line.is_active) return false;

      if (selectedSector && line.sector_id !== selectedSector) {
        return false;
      }

      return true;
    });
  }, [reportingLines, selectedSector]);

  const filteredMappings = useMemo(() => {
    const keyword = search.trim().toLowerCase();

    return mappings.filter((mapping) => {
      const matchesSearch =
        !keyword ||
        mapping.account_code?.toLowerCase().includes(keyword) ||
        mapping.account_name?.toLowerCase().includes(keyword) ||
        mapping.category_name?.toLowerCase().includes(keyword) ||
        mapping.line_name?.toLowerCase().includes(keyword) ||
        mapping.line_code?.toLowerCase().includes(keyword) ||
        mapping.function_name?.toLowerCase().includes(keyword) ||
        mapping.sector_name?.toLowerCase().includes(keyword);

      const line = reportingLines.find(
        (item) => item.id === mapping.reporting_line_id
      );

      const matchesSector =
        !selectedSector || line?.sector_id === selectedSector;

      const account = accounts.find(
        (item) => item.id === mapping.expense_account_id
      );

      const matchesCategory =
        !selectedCategory ||
        account?.category_id === selectedCategory;

      return matchesSearch && matchesSector && matchesCategory;
    });
  }, [
    mappings,
    reportingLines,
    accounts,
    search,
    selectedSector,
    selectedCategory,
  ]);

  const activeCount = mappings.filter((item) => item.is_active).length;
  const inactiveCount = mappings.length - activeCount;

  const openCreateModal = () => {
    setEditingMapping(null);
    setForm(initialForm);
    setError("");
    setModalOpen(true);
  };

  const openEditModal = (mapping: AccountMapping) => {
    setEditingMapping(mapping);

    setForm({
      expense_account_id: mapping.expense_account_id,
      reporting_line_id: mapping.reporting_line_id,
      is_active: mapping.is_active,
    });

    setError("");
    setModalOpen(true);
  };

  const closeModal = () => {
    if (saving) return;

    setModalOpen(false);
    setEditingMapping(null);
    setForm(initialForm);
  };

  const handleSave = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!form.expense_account_id) {
      setError("Please select an expense account.");
      return;
    }

    if (!form.reporting_line_id) {
      setError("Please select an SOE reporting line.");
      return;
    }

    setSaving(true);
    setError("");
    setSuccess("");

    try {
      const payload = {
        expense_account_id: form.expense_account_id,
        reporting_line_id: form.reporting_line_id,
        is_active: form.is_active,
      };

      const url = editingMapping
        ? `/budget/api/soe/management/account-mappings/${editingMapping.id}`
        : "/budget/api/soe/management/account-mappings";

      const response = await fetch(url, {
        method: editingMapping ? "PATCH" : "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message || "Unable to save account mapping.");
      }

      setModalOpen(false);
      setEditingMapping(null);
      setForm(initialForm);

      setSuccess(
        editingMapping
          ? "Account mapping updated successfully."
          : "Account mapping created successfully."
      );

      await fetchMappings();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to save account mapping."
      );
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStatus = async (mapping: AccountMapping) => {
    const action = mapping.is_active ? "deactivate" : "activate";

    if (
      !window.confirm(
        `Are you sure you want to ${action} the mapping for "${mapping.account_name}"?`
      )
    ) {
      return;
    }

    setError("");
    setSuccess("");

    try {
      const response = await fetch(
        `/budget/soe/management/account-mappings/${mapping.id}`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            is_active: !mapping.is_active,
          }),
        }
      );

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(
          result.message || `Unable to ${action} account mapping.`
        );
      }

      setSuccess(
        `Account mapping ${mapping.is_active ? "deactivated" : "activated"} successfully.`
      );

      await fetchMappings();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : `Unable to ${action} account mapping.`
      );
    }
  };

  const columns: SOEColumn<AccountMapping>[] = [
    {
      key: "account",
      label: "Expense Account",
      render: (mapping) => (
        <div>
          <p className="font-semibold text-slate-800">
            {mapping.account_name || "—"}
          </p>
          <p className="mt-0.5 text-xs text-slate-400">
            Account Code: {mapping.account_code || "—"}
          </p>
        </div>
      ),
    },
    {
      key: "category",
      label: "Account Category",
      render: (mapping) => (
        <div>
          <p className="font-medium text-slate-700">
            {mapping.category_name || "—"}
          </p>
          <p className="mt-0.5 text-xs text-slate-400">
            {mapping.category_code || ""}
          </p>
        </div>
      ),
    },
    {
      key: "reporting_line",
      label: "SOE Reporting Line",
      render: (mapping) => (
        <div className="flex min-w-0 items-center gap-2">
          <ArrowRight
            size={15}
            className="shrink-0 text-[#6689A5]"
          />
          <div className="min-w-0">
            <p className="font-medium text-slate-700">
              {mapping.line_name || "—"}
            </p>
            <p className="mt-0.5 text-xs text-slate-400">
              {mapping.line_code || "No line code"}
            </p>
          </div>
        </div>
      ),
    },
    {
      key: "function",
      label: "Function / Sector",
      render: (mapping) => (
        <div>
          <p className="font-medium text-slate-700">
            {mapping.function_name || "—"}
          </p>
          <p className="mt-0.5 text-xs text-slate-400">
            {mapping.sector_name || ""}
          </p>
        </div>
      ),
    },
    {
      key: "status",
      label: "Status",
      render: (mapping) => (
        <span
          className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${
            mapping.is_active
              ? "bg-green-50 text-green-700"
              : "bg-slate-100 text-slate-500"
          }`}
        >
          <span
            className={`h-1.5 w-1.5 rounded-full ${
              mapping.is_active ? "bg-green-500" : "bg-slate-400"
            }`}
          />
          {mapping.is_active ? "Active" : "Inactive"}
        </span>
      ),
    },
    {
      key: "actions",
      label: "Actions",
      className: "text-right",
      render: (mapping) => (
        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={() => openEditModal(mapping)}
            title="Edit mapping"
            className="rounded-lg border border-slate-200 p-2 text-slate-600 transition hover:border-[#6689A5] hover:bg-slate-50 hover:text-[#557791]"
          >
            <Pencil size={15} />
          </button>

          <button
            type="button"
            onClick={() => handleToggleStatus(mapping)}
            title={mapping.is_active ? "Deactivate" : "Activate"}
            className={`rounded-lg border p-2 transition ${
              mapping.is_active
                ? "border-red-100 text-red-600 hover:bg-red-50"
                : "border-green-100 text-green-600 hover:bg-green-50"
            }`}
          >
            <Power size={15} />
          </button>
        </div>
      ),
    },
  ];

  return (
    <div className="min-w-0 space-y-6 p-4 sm:p-6 lg:p-8">
      <SOEPageHeader
        title="SOE Account Mappings"
        description="Map expense accounts to the appropriate SOE reporting lines."
        actionLabel="Add Mapping"
        actionIcon={<Plus size={17} />}
        onAction={openCreateModal}
      />

      {error && !modalOpen && (
        <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          <AlertCircle size={18} className="mt-0.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {success && (
        <div className="flex items-start gap-2 rounded-lg border border-green-200 bg-green-50 p-3 text-sm text-green-700">
          <CheckCircle2 size={18} className="mt-0.5 shrink-0" />
          <span>{success}</span>
          <button
            type="button"
            onClick={() => setSuccess("")}
            className="ml-auto"
            aria-label="Dismiss success message"
          >
            <X size={16} />
          </button>
        </div>
      )}

      {/* Summary */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-slate-500">Total Mappings</p>
              <p className="mt-1 text-2xl font-bold text-slate-800">
                {mappings.length}
              </p>
            </div>
            <div className="rounded-lg bg-blue-50 p-3 text-blue-600">
              <Link2 size={21} />
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-slate-500">Active Mappings</p>
              <p className="mt-1 text-2xl font-bold text-green-700">
                {activeCount}
              </p>
            </div>
            <div className="rounded-lg bg-green-50 p-3 text-green-600">
              <CheckCircle2 size={21} />
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-slate-500">Inactive Mappings</p>
              <p className="mt-1 text-2xl font-bold text-slate-600">
                {inactiveCount}
              </p>
            </div>
            <div className="rounded-lg bg-slate-100 p-3 text-slate-500">
              <Power size={21} />
            </div>
          </div>
        </div>
      </div>

      {/* Records */}
      <section className="space-y-4">
        <div>
          <h2 className="font-semibold text-slate-800">
            Account Mapping Records
          </h2>
          <p className="text-sm text-slate-500">
            {filteredMappings.length} record(s) displayed
          </p>
        </div>

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-[minmax(200px,1fr)_minmax(180px,230px)_minmax(180px,230px)_auto_auto]">
          <div className="relative min-w-0">
            <Search
              size={17}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
            />
            <input
              type="text"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search account mappings..."
              className="w-full rounded-lg border border-slate-200 bg-white py-2.5 pl-9 pr-3 text-sm outline-none transition focus:border-[#6689A5] focus:ring-2 focus:ring-[#6689A5]/15"
            />
          </div>

          <select
            value={selectedCategory}
            onChange={(event) => setSelectedCategory(event.target.value)}
            className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-700 outline-none focus:border-[#6689A5] focus:ring-2 focus:ring-[#6689A5]/15"
          >
            <option value="">All account categories</option>
            {categories.map((category) => (
              <option key={category.id} value={category.id}>
                {category.code ? `${category.code} - ` : ""}
                {category.name}
              </option>
            ))}
          </select>

          <select
            value={selectedSector}
            onChange={(event) => setSelectedSector(event.target.value)}
            className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-700 outline-none focus:border-[#6689A5] focus:ring-2 focus:ring-[#6689A5]/15"
          >
            <option value="">All SOE sectors</option>
            {sectors.map((sector) => (
              <option key={sector.id} value={sector.id}>
                {sector.code ? `${sector.code} - ` : ""}
                {sector.name}
              </option>
            ))}
          </select>

          <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-600">
            <input
              type="checkbox"
              checked={includeInactive}
              onChange={(event) =>
                setIncludeInactive(event.target.checked)
              }
              className="h-4 w-4 rounded border-slate-300 accent-[#6689A5]"
            />
            Include inactive
          </label>

          <button
            type="button"
            onClick={() => {
              fetchAccounts();
              fetchReportingLines();
              fetchMappings();
            }}
            disabled={loading || loadingAccounts || loadingLines}
            className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm font-medium text-slate-600 transition hover:bg-slate-50 disabled:opacity-50"
          >
            <RefreshCw
              size={16}
              className={loading ? "animate-spin" : ""}
            />
            Refresh
          </button>
        </div>

        <SOEDataTable
          columns={columns}
          data={filteredMappings}
          loading={loading}
          getRowKey={(mapping) => mapping.id}
          emptyMessage="No account mappings found."
        />
      </section>

      {/* Create / Edit modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/50 p-0 sm:items-center sm:p-4"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) closeModal();
          }}
        >
          <div className="max-h-[92vh] w-full overflow-y-auto rounded-t-2xl bg-white shadow-2xl sm:max-w-xl sm:rounded-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4 sm:px-6">
              <div>
                <h2 className="text-lg font-bold text-slate-800">
                  {editingMapping
                    ? "Edit Account Mapping"
                    : "Add Account Mapping"}
                </h2>
                <p className="mt-0.5 text-sm text-slate-500">
                  Connect an expense account to an SOE reporting line.
                </p>
              </div>

              <button
                type="button"
                onClick={closeModal}
                disabled={saving}
                className="rounded-lg p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
                aria-label="Close modal"
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-5 p-5 sm:p-6">
              {error && (
                <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                  <AlertCircle size={17} className="mt-0.5 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              <div>
                <label className="mb-1.5 block text-sm font-semibold text-slate-700">
                  Expense Account <span className="text-red-500">*</span>
                </label>
                <select
                  value={form.expense_account_id}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      expense_account_id: event.target.value,
                    }))
                  }
                  required
                  disabled={loadingAccounts}
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-[#6689A5] focus:ring-2 focus:ring-[#6689A5]/15 disabled:opacity-60"
                >
                  <option value="">Select expense account</option>
                  {accounts
                    .filter(
                      (account) =>
                        account.is_active ||
                        account.id === editingMapping?.expense_account_id
                    )
                    .map((account) => (
                      <option key={account.id} value={account.id}>
                        {account.account_code} - {account.account_name}
                        {account.category_name
                          ? ` (${account.category_name})`
                          : ""}
                      </option>
                    ))}
                </select>
                <p className="mt-1 text-xs text-slate-400">
                  Accounts are loaded from your existing expense_accounts
                  table.
                </p>
              </div>

              {form.expense_account_id && (
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                  {(() => {
                    const account = accounts.find(
                      (item) => item.id === form.expense_account_id
                    );

                    if (!account) return null;

                    return (
                      <>
                        <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                          Selected expense account
                        </p>
                        <p className="mt-1 font-semibold text-slate-800">
                          {account.account_code} - {account.account_name}
                        </p>
                        <p className="mt-1 text-xs text-slate-500">
                          Category: {account.category_name || "—"}
                        </p>
                      </>
                    );
                  })()}
                </div>
              )}

              <div>
                <label className="mb-1.5 block text-sm font-semibold text-slate-700">
                  SOE Reporting Line <span className="text-red-500">*</span>
                </label>
                <select
                  value={form.reporting_line_id}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      reporting_line_id: event.target.value,
                    }))
                  }
                  required
                  disabled={loadingLines}
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-[#6689A5] focus:ring-2 focus:ring-[#6689A5]/15 disabled:opacity-60"
                >
                  <option value="">Select reporting line</option>
                  {reportingLines
                    .filter(
                      (line) =>
                        line.is_active ||
                        line.id === editingMapping?.reporting_line_id
                    )
                    .map((line) => (
                      <option key={line.id} value={line.id}>
                        {line.sector_name
                          ? `${line.sector_name} / `
                          : ""}
                        {line.function_name
                          ? `${line.function_name} / `
                          : ""}
                        {line.line_code ? `${line.line_code} - ` : ""}
                        {line.line_name}
                      </option>
                    ))}
                </select>
                <p className="mt-1 text-xs text-slate-400">
                  Each expense account can have only one active SOE reporting
                  line mapping.
                </p>
              </div>

              {form.reporting_line_id && (
                <div className="rounded-lg border border-blue-100 bg-blue-50 p-3">
                  {(() => {
                    const line = reportingLines.find(
                      (item) => item.id === form.reporting_line_id
                    );

                    if (!line) return null;

                    return (
                      <>
                        <p className="text-xs font-semibold uppercase tracking-wide text-blue-600">
                          Selected SOE reporting line
                        </p>
                        <p className="mt-1 font-semibold text-slate-800">
                          {line.line_name}
                        </p>
                        <p className="mt-1 text-xs text-slate-600">
                          {line.sector_name || "No sector"}
                          {line.function_name
                            ? ` • ${line.function_name}`
                            : ""}
                        </p>
                        <p className="mt-1 text-xs text-slate-500">
                          Type: {formatLineType(line.line_type)}
                        </p>
                      </>
                    );
                  })()}
                </div>
              )}

              {editingMapping && (
                <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-700">
                  <input
                    type="checkbox"
                    checked={form.is_active}
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        is_active: event.target.checked,
                      }))
                    }
                    className="h-4 w-4 rounded accent-[#6689A5]"
                  />
                  Active mapping
                </label>
              )}

              <div className="flex flex-col-reverse gap-2 border-t border-slate-100 pt-4 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  onClick={closeModal}
                  disabled={saving}
                  className="rounded-lg border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-600 transition hover:bg-slate-50 disabled:opacity-50"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={saving || loadingAccounts || loadingLines}
                  className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#6689A5] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#557791] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {saving && (
                    <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />
                  )}
                  {saving
                    ? "Saving..."
                    : editingMapping
                      ? "Save Changes"
                      : "Create Mapping"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
