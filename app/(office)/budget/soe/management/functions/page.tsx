
"use client";

import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import {
  Plus,
  Search,
  Pencil,
  X,
  GitBranch,
  RefreshCw,
  AlertCircle,
  CheckCircle2,
  Power,
  Filter,
} from "lucide-react";

import SOEPageHeader from "../../../components/soe-management/SOEPageHeader";
import SOEDataTable, {
  SOEColumn,
} from "../../../components/soe-management/SOEDataTable";

type Sector = {
  id: string;
  sector_code: string;
  sector_name: string;
  is_active: boolean;
};

type SOEFunction = {
  id: string;
  sector_id: string;
  sector_code?: string;
  sector_name?: string;
  function_code: string;
  function_name: string;
  sort_order: number;
  is_active: boolean;
  reporting_line_count?: number;
  created_at?: string;
  updated_at?: string;
};

type FunctionForm = {
  sector_id: string;
  function_code: string;
  function_name: string;
  sort_order: string;
  is_active: boolean;
};

const initialForm: FunctionForm = {
  sector_id: "",
  function_code: "",
  function_name: "",
  sort_order: "0",
  is_active: true,
};

export default function SOEFunctionsPage() {
  const [functions, setFunctions] = useState<SOEFunction[]>([]);
  const [sectors, setSectors] = useState<Sector[]>([]);

  const [loading, setLoading] = useState(true);
  const [loadingSectors, setLoadingSectors] = useState(true);
  const [saving, setSaving] = useState(false);

  const [search, setSearch] = useState("");
  const [selectedSector, setSelectedSector] = useState("");
  const [includeInactive, setIncludeInactive] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingFunction, setEditingFunction] =
    useState<SOEFunction | null>(null);

  const [form, setForm] = useState<FunctionForm>(initialForm);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  // Load sectors for the filter and form.
  const fetchSectors = useCallback(async () => {
    setLoadingSectors(true);

    try {
      const response = await fetch("/budget/api/soe/management/sectors", {
        cache: "no-store",
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message || "Unable to load sectors.");
      }

      setSectors(Array.isArray(result.data) ? result.data : []);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to load sectors."
      );
    } finally {
      setLoadingSectors(false);
    }
  }, []);

  // Load functions using the existing API.
  const fetchFunctions = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const params = new URLSearchParams();

      if (includeInactive) {
        params.set("include_inactive", "true");
      }

      if (selectedSector) {
        params.set("sector_id", selectedSector);
      }

      const response = await fetch(
        `/budget/api/soe/management/functions?${params.toString()}`,
        { cache: "no-store" }
      );

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message || "Unable to load functions.");
      }

      setFunctions(Array.isArray(result.data) ? result.data : []);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to load functions."
      );
    } finally {
      setLoading(false);
    }
  }, [includeInactive, selectedSector]);

  useEffect(() => {
    fetchSectors();
  }, [fetchSectors]);

  useEffect(() => {
    fetchFunctions();
  }, [fetchFunctions]);

  const filteredFunctions = useMemo(() => {
    const keyword = search.trim().toLowerCase();

    if (!keyword) return functions;

    return functions.filter((item) => {
      return (
        item.function_code?.toLowerCase().includes(keyword) ||
        item.function_name?.toLowerCase().includes(keyword) ||
        item.sector_code?.toLowerCase().includes(keyword) ||
        item.sector_name?.toLowerCase().includes(keyword)
      );
    });
  }, [functions, search]);

  const activeCount = functions.filter((item) => item.is_active).length;
  const inactiveCount = functions.length - activeCount;

  const openCreateModal = () => {
    setEditingFunction(null);
    setForm({
      ...initialForm,
      sector_id: selectedSector || "",
    });
    setError("");
    setModalOpen(true);
  };

  const openEditModal = (item: SOEFunction) => {
    setEditingFunction(item);

    setForm({
      sector_id: item.sector_id,
      function_code: item.function_code,
      function_name: item.function_name,
      sort_order: String(item.sort_order ?? 0),
      is_active: item.is_active,
    });

    setError("");
    setModalOpen(true);
  };

  const closeModal = () => {
    if (saving) return;

    setModalOpen(false);
    setEditingFunction(null);
    setForm(initialForm);
  };

  const handleSave = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!form.sector_id) {
      setError("Please select a sector.");
      return;
    }

    if (!form.function_code.trim() || !form.function_name.trim()) {
      setError("Function code and function name are required.");
      return;
    }

    const sortOrder = Number(form.sort_order);

    if (!Number.isInteger(sortOrder) || sortOrder < 0) {
      setError("Sort order must be a non-negative whole number.");
      return;
    }

    setSaving(true);
    setError("");
    setSuccess("");

    try {
      const payload = {
        sector_id: form.sector_id,
        function_code: form.function_code.trim(),
        function_name: form.function_name.trim(),
        sort_order: sortOrder,
        is_active: form.is_active,
      };

      const url = editingFunction
        ? `/budget/api/soe/management/functions/${editingFunction.id}`
        : "/budget/api/soe/management/functions";

      const response = await fetch(url, {
        method: editingFunction ? "PATCH" : "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message || "Unable to save function.");
      }

      setModalOpen(false);
      setEditingFunction(null);
      setForm(initialForm);

      setSuccess(
        editingFunction
          ? "Function updated successfully."
          : "Function created successfully."
      );

      await fetchFunctions();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to save function."
      );
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStatus = async (item: SOEFunction) => {
    const action = item.is_active ? "deactivate" : "activate";

    if (
      !window.confirm(
        `Are you sure you want to ${action} ${item.function_name}?`
      )
    ) {
      return;
    }

    setError("");
    setSuccess("");

    try {
      const response = await fetch(
        `/budget/api/soe/management/functions/${item.id}`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            is_active: !item.is_active,
          }),
        }
      );

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message || `Unable to ${action} function.`);
      }

      setSuccess(
        `Function ${item.is_active ? "deactivated" : "activated"} successfully.`
      );

      await fetchFunctions();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : `Unable to ${action} function.`
      );
    }
  };

  const columns: SOEColumn<SOEFunction>[] = [
    {
      key: "function",
      label: "Function",
      render: (item) => (
        <div>
          <p className="font-semibold text-slate-800">
            {item.function_name}
          </p>
          <p className="mt-0.5 text-xs text-slate-400">
            Code: {item.function_code}
          </p>
        </div>
      ),
    },
    {
      key: "sector",
      label: "Sector",
      render: (item) => (
        <div>
          <p className="font-medium text-slate-700">
            {item.sector_name || "—"}
          </p>
          {item.sector_code && (
            <p className="mt-0.5 text-xs text-slate-400">
              {item.sector_code}
            </p>
          )}
        </div>
      ),
    },
    {
      key: "sort_order",
      label: "Sort Order",
      render: (item) => (
        <span className="inline-flex min-w-9 justify-center rounded-md bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600">
          {item.sort_order}
        </span>
      ),
    },
    {
      key: "reporting_lines",
      label: "Reporting Lines",
      render: (item) => (
        <span className="font-medium text-slate-700">
          {item.reporting_line_count ?? 0}
        </span>
      ),
    },
    {
      key: "status",
      label: "Status",
      render: (item) => (
        <span
          className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${
            item.is_active
              ? "bg-green-50 text-green-700"
              : "bg-slate-100 text-slate-500"
          }`}
        >
          <span
            className={`h-1.5 w-1.5 rounded-full ${
              item.is_active ? "bg-green-500" : "bg-slate-400"
            }`}
          />
          {item.is_active ? "Active" : "Inactive"}
        </span>
      ),
    },
    {
      key: "actions",
      label: "Actions",
      className: "text-right",
      render: (item) => (
        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={() => openEditModal(item)}
            title="Edit function"
            className="rounded-lg border border-slate-200 p-2 text-slate-600 transition hover:border-[#6689A5] hover:bg-slate-50 hover:text-[#557791]"
          >
            <Pencil size={15} />
          </button>

          <button
            type="button"
            onClick={() => handleToggleStatus(item)}
            title={item.is_active ? "Deactivate function" : "Activate function"}
            className={`rounded-lg border p-2 transition ${
              item.is_active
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
        title="SOE Functions"
        description="Manage the functions assigned to each SOE sector."
        actionLabel="Add Function"
        actionIcon={<Plus size={17} />}
        onAction={openCreateModal}
      />

      {/* Feedback */}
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

      {/* Summary cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-slate-500">Total Functions</p>
              <p className="mt-1 text-2xl font-bold text-slate-800">
                {functions.length}
              </p>
            </div>
            <div className="rounded-lg bg-blue-50 p-3 text-blue-600">
              <GitBranch size={21} />
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-slate-500">Active Functions</p>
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
              <p className="text-sm text-slate-500">Inactive Functions</p>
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

      {/* Function records */}
      <section className="space-y-4">
        <div className="flex flex-col gap-3">
          <div>
            <h2 className="font-semibold text-slate-800">
              Function Records
            </h2>
            <p className="text-sm text-slate-500">
              {filteredFunctions.length} record(s) displayed
            </p>
          </div>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-[minmax(220px,1fr)_minmax(220px,280px)_auto_auto]">
            <div className="relative min-w-0">
              <Search
                size={17}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <input
                type="text"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search functions..."
                className="w-full rounded-lg border border-slate-200 bg-white py-2.5 pl-9 pr-3 text-sm outline-none transition focus:border-[#6689A5] focus:ring-2 focus:ring-[#6689A5]/15"
              />
            </div>

            <div className="relative min-w-0">
              <Filter
                size={16}
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <select
                value={selectedSector}
                onChange={(event) => setSelectedSector(event.target.value)}
                disabled={loadingSectors}
                className="w-full appearance-none rounded-lg border border-slate-200 bg-white py-2.5 pl-9 pr-8 text-sm text-slate-700 outline-none transition focus:border-[#6689A5] focus:ring-2 focus:ring-[#6689A5]/15 disabled:opacity-60"
              >
                <option value="">All sectors</option>
                {sectors.map((sector) => (
                  <option key={sector.id} value={sector.id}>
                    {sector.sector_code} - {sector.sector_name}
                  </option>
                ))}
              </select>
            </div>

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
                fetchSectors();
                fetchFunctions();
              }}
              disabled={loading || loadingSectors}
              className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm font-medium text-slate-600 transition hover:bg-slate-50 disabled:opacity-50"
            >
              <RefreshCw
                size={16}
                className={loading ? "animate-spin" : ""}
              />
              Refresh
            </button>
          </div>
        </div>

        <SOEDataTable
          columns={columns}
          data={filteredFunctions}
          loading={loading}
          getRowKey={(item) => item.id}
          emptyMessage="No functions found."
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
          <div className="max-h-[92vh] w-full overflow-y-auto rounded-t-2xl bg-white shadow-2xl sm:max-w-lg sm:rounded-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4 sm:px-6">
              <div>
                <h2 className="text-lg font-bold text-slate-800">
                  {editingFunction ? "Edit Function" : "Add Function"}
                </h2>
                <p className="mt-0.5 text-sm text-slate-500">
                  Assign this function to an SOE sector.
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
                  Sector <span className="text-red-500">*</span>
                </label>
                <select
                  value={form.sector_id}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      sector_id: event.target.value,
                    }))
                  }
                  required
                  disabled={loadingSectors}
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-[#6689A5] focus:ring-2 focus:ring-[#6689A5]/15 disabled:opacity-60"
                >
                  <option value="">Select sector</option>
                  {sectors
                    .filter((sector) => sector.is_active)
                    .map((sector) => (
                      <option key={sector.id} value={sector.id}>
                        {sector.sector_code} - {sector.sector_name}
                      </option>
                    ))}
                </select>
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-semibold text-slate-700">
                  Function Code <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={form.function_code}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      function_code: event.target.value,
                    }))
                  }
                  placeholder="Enter function code"
                  required
                  maxLength={50}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-[#6689A5] focus:ring-2 focus:ring-[#6689A5]/15"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-semibold text-slate-700">
                  Function Name <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={form.function_name}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      function_name: event.target.value,
                    }))
                  }
                  placeholder="Enter function name"
                  required
                  maxLength={255}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-[#6689A5] focus:ring-2 focus:ring-[#6689A5]/15"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-semibold text-slate-700">
                  Sort Order
                </label>
                <input
                  type="number"
                  min="0"
                  step="1"
                  value={form.sort_order}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      sort_order: event.target.value,
                    }))
                  }
                  className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-[#6689A5] focus:ring-2 focus:ring-[#6689A5]/15"
                />
                <p className="mt-1 text-xs text-slate-400">
                  Lower numbers appear first.
                </p>
              </div>

              {editingFunction && (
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
                  Active function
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
                  disabled={saving || loadingSectors}
                  className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#6689A5] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#557791] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {saving && (
                    <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />
                  )}
                  {saving
                    ? "Saving..."
                    : editingFunction
                      ? "Save Changes"
                      : "Create Function"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
