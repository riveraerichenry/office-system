
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Plus,
  Search,
  Pencil,
  X,
  Layers3,
  RefreshCw,
  AlertCircle,
  CheckCircle2,
  Power,
} from "lucide-react";

import SOEPageHeader from "../../../components/soe-management/SOEPageHeader";
import SOEDataTable, {
  SOEColumn,
} from "../../../components/soe-management/SOEDataTable";

type Sector = {
  id: string;
  sector_code: string;
  sector_name: string;
  sort_order: number;
  is_active: boolean;
  function_count?: number;
  created_at?: string;
  updated_at?: string;
};

type SectorForm = {
  sector_code: string;
  sector_name: string;
  sort_order: string;
  is_active: boolean;
};

const initialForm: SectorForm = {
  sector_code: "",
  sector_name: "",
  sort_order: "0",
  is_active: true,
};

export default function SOESectorsPage() {
  const [sectors, setSectors] = useState<Sector[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState("");
  const [includeInactive, setIncludeInactive] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingSector, setEditingSector] = useState<Sector | null>(null);
  const [form, setForm] = useState<SectorForm>(initialForm);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const fetchSectors = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const params = new URLSearchParams();

      if (includeInactive) {
        params.set("include_inactive", "true");
      }

      const response = await fetch(
        `/budget/api/soe/management/sectors?${params.toString()}`,
        { cache: "no-store" }
      );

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
      setLoading(false);
    }
  }, [includeInactive]);

  useEffect(() => {
    fetchSectors();
  }, [fetchSectors]);

  const filteredSectors = useMemo(() => {
    const keyword = search.trim().toLowerCase();

    if (!keyword) return sectors;

    return sectors.filter(
      (sector) =>
        sector.sector_code?.toLowerCase().includes(keyword) ||
        sector.sector_name?.toLowerCase().includes(keyword)
    );
  }, [sectors, search]);

  const activeCount = sectors.filter((sector) => sector.is_active).length;
  const inactiveCount = sectors.length - activeCount;

  const openCreateModal = () => {
    setEditingSector(null);
    setForm(initialForm);
    setError("");
    setModalOpen(true);
  };

  const openEditModal = (sector: Sector) => {
    setEditingSector(sector);
    setForm({
      sector_code: sector.sector_code,
      sector_name: sector.sector_name,
      sort_order: String(sector.sort_order ?? 0),
      is_active: sector.is_active,
    });
    setError("");
    setModalOpen(true);
  };

  const closeModal = () => {
    if (saving) return;
    setModalOpen(false);
    setEditingSector(null);
    setForm(initialForm);
  };

  const handleSave = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!form.sector_code.trim() || !form.sector_name.trim()) {
      setError("Sector code and sector name are required.");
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
        sector_code: form.sector_code.trim(),
        sector_name: form.sector_name.trim(),
        sort_order: sortOrder,
        is_active: form.is_active,
      };

      const url = editingSector
        ? `/api/soe/management/sectors/${editingSector.id}`
        : "/api/soe/management/sectors";

      const response = await fetch(url, {
        method: editingSector ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message || "Unable to save sector.");
      }

      setModalOpen(false);
      setEditingSector(null);
      setForm(initialForm);
      setSuccess(
        editingSector
          ? "Sector updated successfully."
          : "Sector created successfully."
      );

      await fetchSectors();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to save sector.");
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStatus = async (sector: Sector) => {
    const action = sector.is_active ? "deactivate" : "activate";

    if (
      !window.confirm(
        `Are you sure you want to ${action} ${sector.sector_name}?`
      )
    ) {
      return;
    }

    setError("");
    setSuccess("");

    try {
      const response = await fetch(
        `/api/soe/management/sectors/${sector.id}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ is_active: !sector.is_active }),
        }
      );

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message || `Unable to ${action} sector.`);
      }

      setSuccess(
        `Sector ${sector.is_active ? "deactivated" : "activated"} successfully.`
      );

      await fetchSectors();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : `Unable to ${action} sector.`
      );
    }
  };

  const columns: SOEColumn<Sector>[] = [
    {
      key: "sector",
      label: "Sector",
      render: (sector) => (
        <div>
          <p className="font-semibold text-slate-800">
            {sector.sector_name}
          </p>
          <p className="mt-0.5 text-xs text-slate-400">
            Code: {sector.sector_code}
          </p>
        </div>
      ),
    },
    {
      key: "sort_order",
      label: "Sort Order",
      render: (sector) => (
        <span className="inline-flex min-w-9 justify-center rounded-md bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600">
          {sector.sort_order}
        </span>
      ),
    },
    {
      key: "function_count",
      label: "Functions",
      render: (sector) => (
        <span className="font-medium text-slate-700">
          {sector.function_count ?? 0}
        </span>
      ),
    },
    {
      key: "status",
      label: "Status",
      render: (sector) => (
        <span
          className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${
            sector.is_active
              ? "bg-green-50 text-green-700"
              : "bg-slate-100 text-slate-500"
          }`}
        >
          <span
            className={`h-1.5 w-1.5 rounded-full ${
              sector.is_active ? "bg-green-500" : "bg-slate-400"
            }`}
          />
          {sector.is_active ? "Active" : "Inactive"}
        </span>
      ),
    },
    {
      key: "actions",
      label: "Actions",
      className: "text-right",
      render: (sector) => (
        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={() => openEditModal(sector)}
            title="Edit sector"
            className="rounded-lg border border-slate-200 p-2 text-slate-600 transition hover:border-[#6689A5] hover:bg-slate-50 hover:text-[#557791]"
          >
            <Pencil size={15} />
          </button>

          <button
            type="button"
            onClick={() => handleToggleStatus(sector)}
            title={sector.is_active ? "Deactivate sector" : "Activate sector"}
            className={`rounded-lg border p-2 transition ${
              sector.is_active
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
        title="SOE Sectors"
        description="Manage the sectors used to organize the Statement of Expenditures."
        actionLabel="Add Sector"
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
              <p className="text-sm text-slate-500">Total Sectors</p>
              <p className="mt-1 text-2xl font-bold text-slate-800">
                {sectors.length}
              </p>
            </div>
            <div className="rounded-lg bg-blue-50 p-3 text-blue-600">
              <Layers3 size={21} />
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-slate-500">Active Sectors</p>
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
              <p className="text-sm text-slate-500">Inactive Sectors</p>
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

      {/* List */}
      <section className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-semibold text-slate-800">Sector Records</h2>
            <p className="text-sm text-slate-500">
              {filteredSectors.length} record(s) displayed
            </p>
          </div>

          <div className="flex flex-col gap-2 sm:flex-row">
            <div className="relative">
              <Search
                size={17}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <input
                type="text"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search sectors..."
                className="w-full rounded-lg border border-slate-200 bg-white py-2.5 pl-9 pr-3 text-sm outline-none transition focus:border-[#6689A5] focus:ring-2 focus:ring-[#6689A5]/15 sm:w-64"
              />
            </div>

            <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-600">
              <input
                type="checkbox"
                checked={includeInactive}
                onChange={(event) => setIncludeInactive(event.target.checked)}
                className="h-4 w-4 rounded border-slate-300 accent-[#6689A5]"
              />
              Include inactive
            </label>

            <button
              type="button"
              onClick={fetchSectors}
              disabled={loading}
              title="Refresh"
              className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm font-medium text-slate-600 transition hover:bg-slate-50 disabled:opacity-50"
            >
              <RefreshCw
                size={16}
                className={loading ? "animate-spin" : ""}
              />
              <span className="sm:hidden">Refresh</span>
            </button>
          </div>
        </div>

        <SOEDataTable
          columns={columns}
          data={filteredSectors}
          loading={loading}
          getRowKey={(sector) => sector.id}
          emptyMessage="No sectors found."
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
                  {editingSector ? "Edit Sector" : "Add Sector"}
                </h2>
                <p className="mt-0.5 text-sm text-slate-500">
                  Enter the sector information below.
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
                  Sector Code <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={form.sector_code}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      sector_code: event.target.value,
                    }))
                  }
                  placeholder="e.g. 01"
                  required
                  maxLength={50}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-[#6689A5] focus:ring-2 focus:ring-[#6689A5]/15"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-semibold text-slate-700">
                  Sector Name <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={form.sector_name}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      sector_name: event.target.value,
                    }))
                  }
                  placeholder="Enter sector name"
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

              {editingSector && (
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
                  Active sector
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
                  disabled={saving}
                  className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#6689A5] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#557791] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {saving && (
                    <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />
                  )}
                  {saving
                    ? "Saving..."
                    : editingSector
                      ? "Save Changes"
                      : "Create Sector"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
